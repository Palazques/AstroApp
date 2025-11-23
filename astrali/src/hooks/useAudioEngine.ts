import { useRef, useCallback } from 'react';
import { VisualizationPoint } from '../types/api';
import {
    getPlanetFrequency,
    getHouseStageModulation,
    calculatePanFromPosition,
} from '../utils/audioUtils';

interface VoiceNodes {
    oscBase: OscillatorNode;
    oscOctave: OscillatorNode;
    gainBase: GainNode;
    gainOctave: GainNode;
    masterGain: GainNode;
    panner: StereoPannerNode;
    baseVol: number;
    mix: number;
}

export const useAudioEngine = () => {
    const audioContextRef = useRef<AudioContext | null>(null);
    const activeVoicesRef = useRef<Map<string, VoiceNodes>>(new Map());
    const isPlayingRef = useRef(false);

    const initAudio = useCallback(() => {
        if (!audioContextRef.current) {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            audioContextRef.current = new AudioContext();
        }
        if (audioContextRef.current.state === 'suspended') {
            audioContextRef.current.resume();
        }
    }, []);

    const createPlanetVoice = useCallback(
        (
            planetName: string,
            housePos: number,
            distanceAU: number,
            x: number
        ): VoiceNodes | null => {
            if (!audioContextRef.current) return null;

            const freq = getPlanetFrequency(planetName);
            const intensity = getHouseStageModulation(housePos);

            // Distance modulation (0.3 to 40 AU)
            const MIN_DIST = 0.3;
            const MAX_DIST = 40.0;

            const logDist = Math.log(Math.max(MIN_DIST, distanceAU));
            const logMin = Math.log(MIN_DIST);
            const logMax = Math.log(MAX_DIST);

            let mix = (logDist - logMin) / (logMax - logMin);
            mix = Math.max(0, Math.min(1, mix));

            // Master gain
            const masterGain = audioContextRef.current.createGain();
            let baseVol = freq < 200 ? 0.15 : 0.1;
            masterGain.gain.value = baseVol * intensity;

            // Stereo panner
            const panner = audioContextRef.current.createStereoPanner();
            panner.pan.value = calculatePanFromPosition(x);
            panner.connect(audioContextRef.current.destination);
            masterGain.connect(panner);

            // Base oscillator (fundamental)
            const oscBase = audioContextRef.current.createOscillator();
            oscBase.type = 'sine';
            oscBase.frequency.value = freq;

            const gainBase = audioContextRef.current.createGain();
            gainBase.gain.value = 1.0 - mix;

            oscBase.connect(gainBase);
            gainBase.connect(masterGain);
            oscBase.start();

            // Octave oscillator (treble)
            const oscOctave = audioContextRef.current.createOscillator();
            oscOctave.type = 'sine';
            oscOctave.frequency.value = freq * 2;

            const gainOctave = audioContextRef.current.createGain();
            gainOctave.gain.value = mix;

            oscOctave.connect(gainOctave);
            gainOctave.connect(masterGain);
            oscOctave.start();

            return {
                oscBase,
                oscOctave,
                gainBase,
                gainOctave,
                masterGain,
                panner,
                baseVol,
                mix,
            };
        },
        []
    );

    const stopVoice = useCallback((voice: VoiceNodes) => {
        try {
            voice.oscBase.stop();
            voice.oscBase.disconnect();
            voice.oscOctave.stop();
            voice.oscOctave.disconnect();
            voice.gainBase.disconnect();
            voice.gainOctave.disconnect();
            voice.masterGain.disconnect();
            voice.panner.disconnect();
        } catch (e) {
            console.error('Error stopping voice:', e);
        }
    }, []);

    const stop = useCallback(() => {
        activeVoicesRef.current.forEach((voice) => stopVoice(voice));
        activeVoicesRef.current.clear();
        isPlayingRef.current = false;
    }, [stopVoice]);

    const play = useCallback(
        (points: VisualizationPoint[], selectedPlanets: string[]) => {
            initAudio();
            stop(); // Clear existing voices

            isPlayingRef.current = true;

            points.forEach((point) => {
                if (!selectedPlanets.includes(point.name)) return;

                const voice = createPlanetVoice(
                    point.name,
                    point.house_pos || 1.0,
                    point.distance_au || 1.0,
                    point.x || 0
                );

                if (voice) {
                    activeVoicesRef.current.set(point.name, voice);
                }
            });

            console.log('Active voices:', Array.from(activeVoicesRef.current.keys()));
        },
        [initAudio, createPlanetVoice, stop]
    );

    const isPlaying = useCallback(() => {
        return isPlayingRef.current;
    }, []);

    return {
        play,
        stop,
        isPlaying,
    };
};
