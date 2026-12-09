import { useEffect, useState } from 'react';
import { Mic, RotateCcw, Sparkles, Square, Volume2, VolumeX, Wand2 } from 'lucide-react';
import { redesignThemeWithSharron } from '../services/sharronService';
import type { CustomThemeSpec, PageTheme, PlanTier } from '../types';
import {
  AI_MONTHLY_LIMITS,
  getRemainingForBucket,
  type AiMonthlyUsage,
  type AiUsageBucket,
} from '../utils/aiQuotas';
import { sharronVoice } from '../utils/voiceEngine';

interface SharronThemeStudioBarProps {
  planTier: PlanTier;
  actorId?: string | null;
  monthlyAiUsage: AiMonthlyUsage;
  onRecordAiUsage: (bucket: AiUsageBucket) => void;
  currentLayout: PageTheme;
  activeCustomTheme: CustomThemeSpec | null;
  onApplyCustomTheme: (spec: CustomThemeSpec | null) => void;
  showToast: (msg: string) => void;
  compact?: boolean;
}

export function SharronThemeStudioBar({
  planTier,
  actorId = null,
  monthlyAiUsage,
  onRecordAiUsage,
  currentLayout,
  activeCustomTheme,
  onApplyCustomTheme,
  showToast,
  compact = false,
}: SharronThemeStudioBarProps) {
  const [instruction, setInstruction] = useState('');
  const [working, setWorking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceReplyOn, setVoiceReplyOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const themesLimit = AI_MONTHLY_LIMITS[planTier].themeRedesigns;
  const themesRemaining = getRemainingForBucket(monthlyAiUsage, planTier, 'themeRedesigns');
  const hdVoiceRemaining = getRemainingForBucket(monthlyAiUsage, planTier, 'hdVoiceCalls');
  const micRemaining = getRemainingForBucket(monthlyAiUsage, planTier, 'transcribeCalls');

  useEffect(() => {
    return sharronVoice.onSpeakingChange(setIsSpeaking);
  }, []);

  const runRedesign = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || working) return;

    if (themesRemaining <= 0) {
      const msg =
        planTier === 'free'
          ? `Monthly Free theme limit reached (${themesLimit}/${themesLimit}). Upgrade to Pro for 30/mo.`
          : `Monthly theme redesign limit reached (${themesLimit}/${themesLimit}). Resets next month.`;
      setErrorMsg(msg);
      showToast(msg);
      return;
    }

    setWorking(true);
    setErrorMsg(null);
    try {
      const result = await redesignThemeWithSharron(clean, currentLayout, planTier, actorId);
      onRecordAiUsage('themeRedesigns');
      onApplyCustomTheme(result.theme.resetToDefault ? null : result.theme);
      setLastReply(result.reply);
      setInstruction('');
      showToast(`Sharron applied "${result.theme.themeName}"`);
      if (voiceReplyOn) {
        void sharronVoice.speak(result.reply, {
          planTier,
          actorId,
          allowHdVoice: planTier === 'pro' && hdVoiceRemaining > 0,
          onHdVoiceUsed: () => onRecordAiUsage('hdVoiceCalls'),
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to redesign theme right now. Please retry.';
      setErrorMsg(msg);
      showToast(msg);
    } finally {
      setWorking(false);
    }
  };

  const handleToggleMic = async () => {
    if (recording) {
      setRecording(false);
      setTranscribing(true);
      setErrorMsg(null);
      try {
        const transcript = await sharronVoice.stopRecordingAndTranscribe({
          planTier: 'pro',
          actorId,
        });
        onRecordAiUsage('transcribeCalls');
        if (transcript) {
          setInstruction(transcript);
          await runRedesign(transcript);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice capture failed.';
        setErrorMsg(msg);
        showToast(msg);
      } finally {
        setTranscribing(false);
      }
      return;
    }

    if (planTier !== 'pro') {
      const msg = 'Voice mic input is included in Bandlinkz Pro. Type your theme prompt free below.';
      setErrorMsg(msg);
      showToast(msg);
      return;
    }

    if (micRemaining <= 0) {
      const msg = `Monthly voice mic limit reached (${AI_MONTHLY_LIMITS.pro.transcribeCalls}/${AI_MONTHLY_LIMITS.pro.transcribeCalls}). Type your theme prompt instead.`;
      setErrorMsg(msg);
      showToast(msg);
      return;
    }

    try {
      setErrorMsg(null);
      await sharronVoice.startRecording();
      setRecording(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access denied. Type your theme prompt instead.';
      setErrorMsg(msg);
      showToast(msg);
    }
  };

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-bz-accent shrink-0" />
          <span className="text-bz-text font-medium truncate">
            {activeCustomTheme
              ? `${activeCustomTheme.themeName} (${activeCustomTheme.baseLayout})`
              : `Default ${currentLayout[0].toUpperCase()}${currentLayout.slice(1)} theme`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isSpeaking) {
                sharronVoice.stopSpeaking();
              } else {
                setVoiceReplyOn((prev) => !prev);
              }
            }}
            aria-label={voiceReplyOn ? 'Mute Sharron voice replies' : 'Enable Sharron voice replies'}
            className="min-h-[30px] px-2 bz-ctrl bg-bz-input border border-bz-border text-[11px] font-mono text-bz-muted hover:text-bz-text inline-flex items-center gap-1 transition-colors"
          >
            {voiceReplyOn ? (
              <Volume2
                className={`w-3.5 h-3.5 ${isSpeaking ? 'text-bz-accent animate-pulse' : 'text-bz-accent'}`}
              />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{isSpeaking ? 'Stop' : voiceReplyOn ? 'Voice ON' : 'Muted'}</span>
          </button>

          {activeCustomTheme && (
            <button
              type="button"
              onClick={() => {
                onApplyCustomTheme(null);
                setLastReply(null);
                showToast('Reset to default Dark Studio theme');
              }}
              className="min-h-[30px] px-2 bz-ctrl bg-bz-input border border-bz-border text-[11px] font-mono text-bz-muted hover:text-bz-text inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-[11px] font-mono text-bz-muted tabular-nums">
        Themes left this month: {themesRemaining}/{themesLimit} ·{' '}
        {planTier === 'pro'
          ? hdVoiceRemaining > 0
            ? `HD Voice (${hdVoiceRemaining} left)`
            : 'Browser Voice ($0 fallback)'
          : 'Browser Voice ($0) · Mic on Pro'}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runRedesign(instruction);
        }}
        className="flex items-center gap-2"
      >
        <button
          type="button"
          disabled={working || transcribing}
          onClick={() => void handleToggleMic()}
          aria-label={
            recording
              ? 'Stop voice recording'
              : planTier === 'pro'
                ? 'Speak theme direction to Sharron'
                : 'Voice mic input requires Bandlinkz Pro'
          }
          title={planTier === 'pro' ? 'Speak to Sharron' : 'Voice mic unlocks with Bandlinkz Pro'}
          className={`min-w-[44px] min-h-[44px] bz-ctrl border flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 ${
            recording
              ? 'bg-bz-danger text-white border-bz-danger animate-pulse'
              : planTier === 'pro'
                ? 'bg-bz-input border-bz-border hover:border-bz-accent text-bz-text'
                : 'bg-bz-input border-bz-border text-bz-muted hover:border-bz-border-strong'
          }`}
        >
          {recording ? (
            <Square className="w-4 h-4 fill-current" />
          ) : (
            <Mic className={`w-4 h-4 ${planTier === 'pro' ? 'text-bz-accent' : 'text-bz-muted'}`} />
          )}
        </button>

        <input
          type="text"
          maxLength={400}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          disabled={working || transcribing}
          placeholder={
            recording
              ? 'Listening... tap stop when done'
              : transcribing
                ? 'Transcribing your voice...'
                : 'Tell Sharron the vibe, colors, or layout...'
          }
          className="flex-1 min-w-0 min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-xs sm:text-sm text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={working || transcribing || !instruction.trim() || themesRemaining <= 0}
          className="min-h-[44px] px-3.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>{working ? 'Styling...' : 'Redesign'}</span>
        </button>
      </form>

      {lastReply && !errorMsg && (
        <p className="text-xs text-bz-muted leading-relaxed">
          <span className="font-mono text-bz-accent">Sharron:</span> {lastReply}
        </p>
      )}

      {errorMsg && <p className="text-xs text-bz-danger leading-relaxed">{errorMsg}</p>}
    </div>
  );
}
