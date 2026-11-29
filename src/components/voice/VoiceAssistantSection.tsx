import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Edit2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Customer, ExtractedIntent, SupportedLanguage, ValidationResult } from '../../types';
import { VoiceWaveform } from './VoiceWaveform';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { intentParserService } from '../../services/intentParserService';
import { speechSynthesisService } from '../../services/speechSynthesisService';
import { dataService } from '../../services/dataService';

interface VoiceAssistantSectionProps {
  customers: Customer[];
  selectedLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onTransactionComplete: () => void;
  onClose?: () => void;
  isStandalone?: boolean;
}

type AssistantPhase =
  | 'idle'
  | 'listening'
  | 'transcribing'
  | 'confirming'
  | 'executing'
  | 'success'
  | 'balance_result'
  | 'error';

export const VoiceAssistantSection: React.FC<VoiceAssistantSectionProps> = ({
  customers,
  selectedLanguage,
  onLanguageChange,
  onTransactionComplete,
  onClose,
  isStandalone = false,
}) => {
  const {
    isListening,
    transcript,
    interimTranscript,
    error: speechError,
    errorDetails,
    activeProvider,
    availableProviders,
    setActiveProvider,
    startListening,
    stopListening,
    resetTranscript,
    setManualTranscript,
  } = useSpeechRecognition(selectedLanguage);

  const [phase, setPhase] = useState<AssistantPhase>('idle');
  const [selectedAudioTest, setSelectedAudioTest] = useState<string | null>(null);
  const [editableTranscript, setEditableTranscript] = useState('');
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [manualInputFallback, setManualInputFallback] = useState('');

  // Extracted intent and validation
  const [extractedIntent, setExtractedIntent] = useState<ExtractedIntent | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [spokenMessage, setSpokenMessage] = useState<string>('');
  const [balanceQueryResult, setBalanceQueryResult] = useState<{
    customerName: string;
    balance: number;
  } | null>(null);

  // Form editing for confirmation adjustments
  const [editAmount, setEditAmount] = useState<string>('');
  const [editProduct, setEditProduct] = useState<string>('');
  const [editQuantity, setEditQuantity] = useState<string>('');
  const [editUnit, setEditUnit] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Update phase when speech recognition status changes
  useEffect(() => {
    if (isListening) {
      setPhase('listening');
    } else if (phase === 'listening' && (transcript || interimTranscript)) {
      setPhase('transcribing');
      processTranscript(transcript || interimTranscript);
    }
  }, [isListening, transcript]);

  // Handle browser speech errors
  useEffect(() => {
    if (speechError) {
      setErrorMessage(speechError);
      setPhase('error');
    }
  }, [speechError]);

  // Keep editable transcript in sync
  useEffect(() => {
    const fullText = (transcript + ' ' + interimTranscript).trim();
    if (fullText) {
      setEditableTranscript(fullText);
    }
  }, [transcript, interimTranscript]);

  const handleStartRecording = () => {
    setErrorMessage('');
    resetTranscript();
    setExtractedIntent(null);
    setValidation(null);
    setSpokenMessage('');
    setBalanceQueryResult(null);
    startListening(selectedLanguage);
  };

  const handleStopRecording = () => {
    stopListening();
  };

  // Step 3: Intent Extraction and Step 4: Validation
  const processTranscript = async (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setErrorMessage('No voice detected. Please speak clearly into the microphone.');
      setPhase('error');
      return;
    }

    try {
      setPhase('transcribing');
      const extracted = await intentParserService.extractIntent(clean, selectedLanguage, customers);
      setExtractedIntent(extracted);

      const val = await intentParserService.validateExtractedIntent(extracted, customers);
      setValidation(val);

      setEditAmount(extracted.amount ? String(extracted.amount) : '');
      setEditProduct(extracted.description || '');
      setEditQuantity(extracted.quantity ? String(extracted.quantity) : '');
      setEditUnit(extracted.unit || 'kg');

      if (val.matchedCustomer) {
        setSelectedCustomerId(val.matchedCustomer.id);
      } else if (val.ambiguousMatches && val.ambiguousMatches.length > 0) {
        setSelectedCustomerId(val.ambiguousMatches[0].id);
      }

      if (extracted.intent === 'balance_query') {
        await handleExecuteBalanceQuery(extracted, val);
        return;
      }

      setPhase('confirming');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to process voice command.');
      setPhase('error');
    }
  };

  // Section 6: Balance Query Workflow
  const handleExecuteBalanceQuery = async (
    extracted: ExtractedIntent,
    val: ValidationResult
  ) => {
    const targetCustomer = val.matchedCustomer;
    if (!targetCustomer) {
      setErrorMessage(`Customer "${extracted.customer_name}" not found to check balance.`);
      setPhase('error');
      return;
    }

    try {
      const currentBalance = await dataService.getCustomerBalance(targetCustomer.id);
      setBalanceQueryResult({
        customerName: targetCustomer.name,
        balance: currentBalance,
      });

      const speech = intentParserService.generateSpokenConfirmation(
        extracted,
        targetCustomer.name,
        currentBalance
      );
      setSpokenMessage(speech);
      setPhase('balance_result');

      speakResponse(speech, selectedLanguage);
    } catch (err: any) {
      setErrorMessage('Failed to query database balance.');
      setPhase('error');
    }
  };

  // Dynamic re-validation on amount edit
  const handleAmountChange = (newVal: string) => {
    setEditAmount(newVal);
    const num = parseFloat(newVal);
    if (!extractedIntent) return;

    const currentCustomer =
      customers.find((c) => c.id === (selectedCustomerId || validation?.matchedCustomer?.id)) ||
      validation?.matchedCustomer;
    const currentBalance = currentCustomer?.outstanding_balance || 0;

    const newIssues: { field: any; message: string; type: 'error' | 'warning' }[] = [];
    if (!num || isNaN(num) || num <= 0) {
      newIssues.push({
        field: 'amount',
        message: 'A positive financial amount in rupees is required.',
        type: 'error',
      });
    } else if (extractedIntent.intent === 'repayment' && num > currentBalance) {
      newIssues.push({
        field: 'repayment_excess',
        message: `Repayment amount ₹${num} exceeds customer's outstanding balance of ₹${currentBalance}. Repayments cannot exceed balance.`,
        type: 'error',
      });
    }

    setValidation((prev) => {
      if (!prev) return null;
      const otherIssues = prev.issues.filter(
        (i) => i.field !== 'amount' && i.field !== 'repayment_excess'
      );
      const allIssues = [...otherIssues, ...newIssues];
      return {
        ...prev,
        issues: allIssues,
        isValid: !allIssues.some((i) => i.type === 'error'),
      };
    });
  };

  // Step 6: Database Update
  const handleConfirmTransaction = async () => {
    if (!extractedIntent || !validation || isSaving || !validation.isValid) return;

    let customerId = selectedCustomerId || validation.matchedCustomer?.id;
    let customerName = validation.matchedCustomer?.name || extractedIntent.customer_name;

    const amountNumber = parseFloat(editAmount);
    if (!amountNumber || isNaN(amountNumber) || amountNumber <= 0) {
      setErrorMessage('Please provide a valid positive amount in rupees.');
      return;
    }

    setIsSaving(true);
    setPhase('executing');
    try {
      if (!customerId && extractedIntent.customer_name) {
        const newCust = await dataService.createCustomer(extractedIntent.customer_name);
        customerId = newCust.id;
        customerName = newCust.name;
      }

      if (!customerId) {
        throw new Error('Please select or specify a valid customer.');
      }

      const txType = extractedIntent.intent === 'repayment' ? 'repayment' : 'credit_sale';
      const qty = editQuantity ? parseFloat(editQuantity) : undefined;

      const { newBalance } = await dataService.recordTransaction({
        customerId,
        type: txType,
        amount: amountNumber,
        description: editProduct || (txType === 'repayment' ? 'Repayment' : 'Grocery sale'),
        quantity: qty,
        unit: editUnit || undefined,
      });

      const speech = intentParserService.generateSpokenConfirmation(
        { ...extractedIntent, amount: amountNumber, description: editProduct },
        customerName,
        newBalance
      );
      setSpokenMessage(speech);
      setPhase('success');

      confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#145C45', '#DDEEE4', '#F8F7F2'],
      });

      speakResponse(speech, selectedLanguage);
      onTransactionComplete();
    } catch (err: any) {
      setErrorMessage(err.message || 'Transaction submission failed.');
      setPhase('error');
    } finally {
      setIsSaving(false);
    }
  };

  const speakResponse = (text: string, lang: SupportedLanguage) => {
    speechSynthesisService.speak(text, lang);
  };

  const handleManualTranscriptSubmit = () => {
    if (!editableTranscript.trim()) return;
    setIsEditingTranscript(false);
    setManualTranscript(editableTranscript);
    processTranscript(editableTranscript);
  };

  const handleTextFallbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInputFallback.trim()) return;
    setEditableTranscript(manualInputFallback);
    processTranscript(manualInputFallback);
    setManualInputFallback('');
  };

  const getPromptHint = () => {
    if (selectedLanguage === 'hi-IN') {
      return 'उदाहरण: "राजू ने 120 रुपये का दो किलो चावल उधार लिया" या "राजू ने 100 रुपये दिए"';
    }
    if (selectedLanguage === 'kn-IN') {
      return 'ಉದಾಹರಣೆ: "ರಾಜು 120 ರೂಪಾಯಿ ಅಕ್ಕಿ ಸಾಲ ತಗೊಂಡಿದ್ದಾರೆ" ಅಥವಾ "ರಾಜು ಬಾಕಿ ಎಷ್ಟು?"';
    }
    return 'Example: "Raju took two kilos of rice worth 120 rupees on credit" or "How much does Raju owe me?"';
  };

  return (
    <div className={`bg-white rounded-3xl shadow-card border border-mint/60 p-5 ${isStandalone ? 'max-w-xl mx-auto' : ''}`}>
      {/* Top Header */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-mint flex items-center justify-center text-forest font-bold text-sm">
            बोल
          </div>
          <div>
            <h2 className="font-bold text-base text-charcoal flex items-center gap-1.5">
              <span>Voice Assistant</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-forest-50 text-forest border border-forest/10">
                Kirana AI
              </span>
            </h2>
            <p className="text-xs text-charcoal-muted">Speak natural Hindi, English or Kannada</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedLanguage}
            onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
            className="text-xs bg-offwhite border border-gray-200 rounded-lg px-2 py-1 text-charcoal font-medium focus:outline-none"
            aria-label="Assistant language"
          >
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">हिन्दी (Hindi)</option>
            <option value="kn-IN">ಕನ್ನಡ (Kannada)</option>
          </select>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-charcoal-subtle hover:text-charcoal hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Indic Speech Provider Selector */}
      <div className="flex items-center justify-between bg-offwhite/90 border border-gray-200/80 rounded-2xl px-3 py-1.5 mt-3 mb-1">
        <div className="flex items-center gap-1.5 text-[11px] text-charcoal-muted">
          <Sparkles className="w-3.5 h-3.5 text-forest" />
          <span className="font-semibold text-charcoal">Speech Provider:</span>
        </div>
        <div className="flex items-center gap-1">
          {availableProviders.map((prov) => (
            <button
              key={prov.id}
              onClick={() => setActiveProvider(prov.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all ${
                activeProvider === prov.id
                  ? 'bg-forest text-white shadow-sm'
                  : 'text-charcoal-muted hover:text-charcoal hover:bg-white'
              }`}
              title={prov.description}
            >
              {prov.name.includes('BHASHINI') ? 'BHASHINI (Indic)' : 'Web Speech'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Interactive Stage */}
      <div className="my-6 flex flex-col items-center justify-center text-center">
        {/* Real Audio Acceptance Test Selector */}
        <div className="mb-3 flex items-center justify-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-semibold text-charcoal-muted uppercase">Voice Sample:</span>
          {[
            { id: 'en', label: 'English: Rice 120' },
            { id: 'repayment_hi', label: 'Hindi Repay: ₹50' },
            { id: 'query_kn', label: 'Kannada Query: Raju' },
            { id: 'hi', label: 'Hindi: चावल 120' },
            { id: 'kn', label: 'Kannada: ಅಕ್ಕಿ 120' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                const next = selectedAudioTest === t.id ? null : t.id;
                setSelectedAudioTest(next);
                (window as any).__bolsetu_test_audio = next;
                if (next === 'hi' || next === 'repayment_hi') onLanguageChange('hi-IN');
                else if (next === 'kn' || next === 'query_kn') onLanguageChange('kn-IN');
                else if (next === 'en') onLanguageChange('en-IN');
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                selectedAudioTest === t.id
                  ? 'bg-forest text-white border-forest shadow-sm'
                  : 'bg-white text-charcoal border-gray-200 hover:bg-gray-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Large Primary Mic Visual Element */}
        <div className="relative my-2">
          {isListening && (
            <div className="absolute inset-0 -m-4 rounded-full bg-forest/15 animate-ping opacity-75" />
          )}

          <button
            onClick={isListening ? handleStopRecording : handleStartRecording}
            className={`relative z-10 w-24 h-24 rounded-full flex flex-col items-center justify-center transition-all transform active:scale-95 shadow-float ${
              isListening
                ? 'bg-red-500 text-white ring-8 ring-red-100'
                : 'bg-forest text-mint hover:bg-forest-light ring-8 ring-mint/40 hover:ring-mint'
            }`}
            aria-label={isListening ? 'Stop listening' : 'Start speaking'}
          >
            {isListening ? (
              <MicOff className="w-10 h-10 animate-pulse" />
            ) : (
              <Mic className="w-10 h-10" />
            )}
            <span className="text-[11px] font-bold mt-1 tracking-tight">
              {isListening ? 'Stop' : 'Tap & Speak'}
            </span>
          </button>
        </div>

        {/* Dynamic Status / Waveform */}
        <div className="mt-4 w-full max-w-sm">
          {isListening ? (
            <div className="space-y-2">
              <VoiceWaveform isListening={true} />
              <p className="text-xs font-semibold text-forest animate-pulse">
                Listening in {selectedLanguage === 'hi-IN' ? 'Hindi' : selectedLanguage === 'kn-IN' ? 'Kannada' : 'English'}...
              </p>
            </div>
          ) : (
            <p className="text-xs text-charcoal-muted font-medium bg-offwhite/80 py-1.5 px-3 rounded-full border border-gray-200/60 inline-block">
              {getPromptHint()}
            </p>
          )}
        </div>
      </div>

      {/* Speech Transcription & Editable Field (Step 2) */}
      {(transcript || interimTranscript || isEditingTranscript) && (
        <div className="mb-4 bg-offwhite rounded-2xl p-3.5 border border-gray-200">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold text-charcoal-muted uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-forest" />
              Recognised Voice Transcript
            </span>
            <button
              onClick={() => setIsEditingTranscript(!isEditingTranscript)}
              className="text-xs text-forest hover:underline flex items-center gap-1 font-medium"
            >
              <Edit2 className="w-3 h-3" />
              {isEditingTranscript ? 'Done' : 'Edit Transcript'}
            </button>
          </div>

          {isEditingTranscript ? (
            <div className="space-y-2">
              <textarea
                value={editableTranscript}
                onChange={(e) => setEditableTranscript(e.target.value)}
                className="w-full text-sm bg-white border border-gray-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-forest text-charcoal"
                rows={2}
                placeholder="Edit or correct recognised words..."
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={handleManualTranscriptSubmit}
                  className="px-3 py-1 bg-forest text-white text-xs font-semibold rounded-lg hover:bg-forest-light"
                >
                  Reprocess Transcript
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-charcoal font-medium italic">
              "{editableTranscript || transcript || interimTranscript}"
            </p>
          )}
        </div>
      )}

      {/* Confirmation Card for Credit Sale & Repayment (Step 5) */}
      {phase === 'confirming' && extractedIntent && (
        <div className="mb-4 bg-white border-2 border-forest/20 rounded-2xl p-4 shadow-subtle space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  extractedIntent.intent === 'repayment'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {extractedIntent.intent === 'repayment' ? 'Repayment Received' : 'Credit Sale (Udhaar)'}
              </span>
              <span className="text-[11px] font-medium text-charcoal-subtle">
                Confidence: {(extractedIntent.confidence * 100).toFixed(0)}%
              </span>
            </div>
            <span className="text-[11px] px-2 py-0.5 bg-gray-100 text-charcoal-muted rounded font-mono">
              {extractedIntent.provider === 'server-ai' ? 'Live AI' : 'Deterministic Engine'}
            </span>
          </div>

          {validation?.issues && validation.issues.length > 0 && (
            <div className="space-y-1.5">
              {validation.issues.map((iss, idx) => (
                <div
                  key={idx}
                  className={`text-xs p-2 rounded-lg flex items-start gap-1.5 ${
                    iss.type === 'error'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{iss.message}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
              Customer Name
            </label>
            {validation?.ambiguousMatches ? (
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full bg-offwhite border border-gray-300 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal focus:ring-2 focus:ring-forest"
              >
                {validation.ambiguousMatches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Current balance: ₹{c.outstanding_balance || 0})
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center justify-between p-2.5 bg-offwhite rounded-xl border border-gray-200">
                <span className="font-semibold text-sm text-charcoal">
                  {validation?.matchedCustomer?.name || extractedIntent.customer_name}
                </span>
                {validation?.matchedCustomer && (
                  <span className="text-xs text-charcoal-muted">
                    Balance: ₹{validation.matchedCustomer.outstanding_balance || 0}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
                Amount (₹ INR)
              </label>
              <input
                type="number"
                value={editAmount}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="w-full font-bold text-base bg-offwhite border border-gray-300 rounded-xl px-3 py-2 focus:ring-2 focus:ring-forest text-forest"
                placeholder="120"
              />
            </div>
            {extractedIntent.intent === 'credit_sale' && (
              <div>
                <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
                  Item / Product
                </label>
                <input
                  type="text"
                  value={editProduct}
                  onChange={(e) => setEditProduct(e.target.value)}
                  className="w-full text-sm font-medium bg-offwhite border border-gray-300 rounded-xl px-3 py-2 focus:ring-2 focus:ring-forest text-charcoal"
                  placeholder="Rice"
                />
              </div>
            )}
          </div>

          {extractedIntent.intent === 'credit_sale' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
                  Quantity
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={editQuantity}
                  onChange={(e) => setEditQuantity(e.target.value)}
                  className="w-full text-sm bg-offwhite border border-gray-300 rounded-xl px-3 py-2 text-charcoal"
                  placeholder="2"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
                  Unit
                </label>
                <select
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value)}
                  className="w-full text-sm bg-offwhite border border-gray-300 rounded-xl px-3 py-2 text-charcoal"
                >
                  <option value="kg">kg (kilos)</option>
                  <option value="litre">litre</option>
                  <option value="packet">packet</option>
                  <option value="tin">tin</option>
                  <option value="bag">bag</option>
                  <option value="piece">piece</option>
                </select>
              </div>
            </div>
          )}

          <div className="bg-mint-light/60 p-2.5 rounded-xl border border-mint text-xs text-forest-dark font-medium">
            "{validation?.matchedCustomer?.name || extractedIntent.customer_name}{' '}
            {extractedIntent.intent === 'repayment' ? 'paid' : 'purchased'}{' '}
            {editProduct || 'items'} worth ₹{editAmount || 0}
            {extractedIntent.intent === 'credit_sale' ? ' on credit' : ''}. Should I save this transaction?"
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={handleConfirmTransaction}
              disabled={isSaving || (validation ? !validation.isValid : false)}
              className="flex-1 bg-forest text-white py-2.5 px-4 rounded-xl font-bold text-sm hover:bg-forest-light active:scale-98 transition shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4 text-mint" />
              <span>{isSaving ? 'Saving...' : 'Confirm Transaction'}</span>
            </button>
            <button
              onClick={() => {
                setPhase('idle');
                resetTranscript();
              }}
              className="px-3 py-2.5 border border-gray-300 rounded-xl text-xs font-semibold text-charcoal-muted hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Balance Query Result Card */}
      {phase === 'balance_result' && balanceQueryResult && (
        <div className="mb-4 bg-mint-light/50 border border-mint rounded-2xl p-4 text-left space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-forest uppercase tracking-wider">
              Customer Balance Statement
            </span>
            <button
              onClick={() => speakResponse(spokenMessage, selectedLanguage)}
              className="p-1.5 rounded-lg bg-forest text-white hover:bg-forest-light text-xs flex items-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Replay Spoken Voice</span>
            </button>
          </div>

          <div className="bg-white rounded-xl p-3 border border-mint/60 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-charcoal-muted">Customer Name</p>
              <p className="text-base font-bold text-charcoal">{balanceQueryResult.customerName}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-charcoal-muted">Authoritative Outstanding</p>
              <p className="text-xl font-bold text-forest">₹{balanceQueryResult.balance}</p>
            </div>
          </div>

          {spokenMessage && (
            <p className="text-xs font-medium text-forest-dark bg-white/80 p-2 rounded-lg border border-mint/40">
              🔊 "{spokenMessage}"
            </p>
          )}

          <div className="flex justify-end">
            <button
              onClick={() => {
                setPhase('idle');
                resetTranscript();
              }}
              className="px-4 py-1.5 bg-forest text-white text-xs font-semibold rounded-lg hover:bg-forest-light"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Transaction Success State */}
      {phase === 'success' && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-bold text-base text-emerald-900">Transaction Recorded!</h3>
            <p className="text-xs text-emerald-700 mt-1">
              Ledger and balance updated successfully in the database.
            </p>
          </div>

          {spokenMessage && (
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100 text-left flex items-start gap-2">
              <button
                onClick={() => speakResponse(spokenMessage, selectedLanguage)}
                className="mt-0.5 p-1 rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-200 flex-shrink-0"
                title="Replay voice response"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
              <p className="text-xs text-charcoal font-medium">"{spokenMessage}"</p>
            </div>
          )}

          <button
            onClick={() => {
              setPhase('idle');
              resetTranscript();
              setExtractedIntent(null);
            }}
            className="w-full py-2 bg-forest text-white text-xs font-bold rounded-xl hover:bg-forest-light"
          >
            Record Another Transaction
          </button>
        </div>
      )}

      {/* Error State with Diagnostic & Provider Guidance */}
      {phase === 'error' && (
        <div className="mb-4 bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-2 text-left">
          <div className="flex items-center justify-between text-amber-900 font-semibold text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />
              <span>{errorDetails?.code === 'network' ? 'Speech Network Notice' : 'Voice Command Notice'}</span>
            </div>
            {errorDetails?.providerId && (
              <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-mono font-medium">
                {errorDetails.providerId === 'bhashini' ? 'BHASHINI' : 'Web Speech'}
              </span>
            )}
          </div>
          <p className="text-xs text-amber-900 font-medium">{errorMessage}</p>
          {errorDetails?.diagnostic && (
            <p className="text-[11px] text-charcoal-muted bg-white/80 p-2.5 rounded-xl border border-amber-100/80 leading-relaxed">
              {errorDetails.diagnostic}
            </p>
          )}
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <button
              onClick={handleStartRecording}
              className="px-3 py-1.5 bg-forest text-white text-xs font-semibold rounded-lg flex items-center gap-1 shadow-sm hover:bg-forest-light transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retry Voice</span>
            </button>
            {activeProvider === 'web-speech' && (
              <button
                onClick={() => {
                  setActiveProvider('bhashini');
                  setErrorMessage('');
                  setPhase('idle');
                }}
                className="px-3 py-1.5 bg-mint text-forest-dark text-xs font-semibold rounded-lg border border-forest/20 hover:bg-mint-light transition"
              >
                <span>Switch to BHASHINI</span>
              </button>
            )}
            {activeProvider === 'bhashini' && (
              <button
                onClick={() => {
                  setActiveProvider('web-speech');
                  setErrorMessage('');
                  setPhase('idle');
                }}
                className="px-3 py-1.5 bg-mint text-forest-dark text-xs font-semibold rounded-lg border border-forest/20 hover:bg-mint-light transition"
              >
                <span>Switch to Web Speech</span>
              </button>
            )}
            <button
              onClick={() => {
                setPhase('idle');
                setErrorMessage('');
                const input = document.getElementById('manual-voice-fallback-input');
                input?.focus();
              }}
              className="px-3 py-1.5 border border-gray-300 text-charcoal-muted text-xs font-semibold rounded-lg hover:bg-white transition"
            >
              Type Below
            </button>
          </div>
        </div>
      )}

      {/* Non-Speech Text Input Fallback */}
      <div className="pt-3 border-t border-gray-100">
        <form onSubmit={handleTextFallbackSubmit} className="flex items-center gap-2">
          <input
            id="manual-voice-fallback-input"
            type="text"
            value={manualInputFallback}
            onChange={(e) => setManualInputFallback(e.target.value)}
            placeholder="Or type here (e.g. Raju 120 rupees rice credit)..."
            className="flex-1 text-xs bg-offwhite border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-forest text-charcoal"
          />
          <button
            type="submit"
            disabled={!manualInputFallback.trim()}
            className="px-3 py-2 bg-forest text-white rounded-xl text-xs font-semibold disabled:opacity-40 hover:bg-forest-light flex items-center gap-1"
          >
            <span>Process</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </form>
        <p className="text-[10px] text-charcoal-subtle mt-1 text-center">
          Text fallback is available if microphone is unavailable or environment is noisy.
        </p>
      </div>
    </div>
  );
};
