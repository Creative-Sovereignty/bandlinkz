import { speakWithSharron, transcribeForSharron } from '../services/sharronService';
import type { PlanTier } from '../types';

export interface SharronSpeakOptions {
  planTier?: PlanTier;
  actorId?: string | null;
  allowHdVoice?: boolean;
  onHdVoiceUsed?: () => void;
}

export interface SharronTranscribeOptions {
  planTier?: PlanTier;
  actorId?: string | null;
}

class SharronVoiceController {
  private currentAudio: HTMLAudioElement | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private speakingListeners = new Set<(speaking: boolean) => void>();

  private notifySpeaking(active: boolean) {
    this.speakingListeners.forEach((cb) => cb(active));
  }

  public onSpeakingChange(cb: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(cb);
    return () => {
      this.speakingListeners.delete(cb);
    };
  }

  public stopSpeaking(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {
        // Ignore teardown errors
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }
    this.notifySpeaking(false);
  }

  private speakWithBrowser(clean: string): 'browser' | 'failed' {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.rate = 1.02;
        utterance.pitch = 1.0;
        utterance.onend = () => this.notifySpeaking(false);
        utterance.onerror = () => this.notifySpeaking(false);
        window.speechSynthesis.speak(utterance);
        return 'browser';
      } catch {
        this.notifySpeaking(false);
        return 'failed';
      }
    }
    this.notifySpeaking(false);
    return 'failed';
  }

  public async speak(
    text: string,
    options: SharronSpeakOptions = {},
  ): Promise<'gemini' | 'browser' | 'failed'> {
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 560);
    if (!clean) return 'failed';

    this.stopSpeaking();
    this.notifySpeaking(true);

    const useHdGemini = options.planTier === 'pro' && options.allowHdVoice !== false;
    if (!useHdGemini) {
      // Free tier & post-cap Pro fallback: zero-cost native browser SpeechSynthesis
      return this.speakWithBrowser(clean);
    }

    try {
      const { audioBase64, mimeType } = await speakWithSharron(
        clean,
        'pro',
        options.actorId ?? undefined,
      );
      options.onHdVoiceUsed?.();

      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      this.currentAudio = audio;

      await new Promise<void>((resolve, reject) => {
        audio.onended = () => {
          this.currentAudio = null;
          this.notifySpeaking(false);
          resolve();
        };
        audio.onerror = () => {
          this.currentAudio = null;
          this.notifySpeaking(false);
          reject(new Error('Audio playback failed'));
        };
        void audio.play().catch((err) => {
          this.currentAudio = null;
          this.notifySpeaking(false);
          reject(err);
        });
      });

      return 'gemini';
    } catch {
      return this.speakWithBrowser(clean);
    }
  }

  public isRecordingSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  public async startRecording(): Promise<void> {
    if (!this.isRecordingSupported()) {
      throw new Error(
        'Microphone recording is not available in this browser. Type your request instead.',
      );
    }

    this.stopSpeaking();
    this.chunks = [];

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.mediaStream = stream;

    const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const supportedType = preferredTypes.find(
      (type) =>
        typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type),
    );

    const recorder = supportedType
      ? new MediaRecorder(stream, { mimeType: supportedType })
      : new MediaRecorder(stream);

    this.mediaRecorder = recorder;
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };
    recorder.start();
  }

  public async stopRecordingAndTranscribe(
    options: SharronTranscribeOptions = {},
  ): Promise<string> {
    const recorder = this.mediaRecorder;
    if (!recorder) {
      throw new Error('No active recording found.');
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        resolve(new Blob(this.chunks, { type: mime }));
      };
      recorder.onerror = () => reject(new Error('Voice capture interrupted.'));
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        const mime = recorder.mimeType || 'audio/webm';
        resolve(new Blob(this.chunks, { type: mime }));
      }
    });

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
    this.chunks = [];

    if (blob.size < 200) {
      throw new Error('Recording was too short. Hold or speak for at least a second.');
    }

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        if (commaIdx < 0) {
          reject(new Error('Failed to encode audio clip.'));
          return;
        }
        resolve(result.slice(commaIdx + 1));
      };
      reader.onerror = () => reject(new Error('Failed to read audio recording.'));
      reader.readAsDataURL(blob);
    });

    const mimeType = (blob.type || 'audio/webm').split(';')[0].trim();
    return transcribeForSharron(
      base64,
      mimeType,
      options.planTier ?? 'pro',
      options.actorId ?? undefined,
    );
  }

  public cancelRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
    this.chunks = [];
  }
}

export const sharronVoice = new SharronVoiceController();
