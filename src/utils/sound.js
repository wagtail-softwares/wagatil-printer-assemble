// Logo click sound - simple beep tone
export const playLogoSound = () => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800; // Frequency in Hz
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.2);
};

// Welcome speech greeting
export const playWelcomeSpeech = () => {
    if ('speechSynthesis' in window) {
        // Cancel any ongoing speech
        window.speechSynthesis.cancel();

        const speak = () => {
            const utterance = new SpeechSynthesisUtterance("Welcome to Wagtail");
            utterance.rate = 1.0;
            utterance.pitch = 1.0;
            utterance.volume = 1.0;

            // Find a professional sounding voice if possible
            const voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
                // Try to find a nice English voice
                const preferredVoice = voices.find(v => v.lang.includes('en-GB')) ||
                    voices.find(v => v.lang.includes('en-US')) ||
                    voices.find(v => v.lang.includes('en'));
                if (preferredVoice) utterance.voice = preferredVoice;
            }

            try {
                window.speechSynthesis.speak(utterance);
            } catch (error) {
                console.log('Speech synthesis failed:', error);
            }
        };

        // Voices might not be loaded yet, wait for them
        if (window.speechSynthesis.getVoices().length === 0) {
            window.speechSynthesis.addEventListener('voiceschanged', speak, { once: true });
        } else {
            speak();
        }
    }
};
