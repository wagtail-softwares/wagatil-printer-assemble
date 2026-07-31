import { useEffect, useRef } from 'react';

export const useScanner = (onScan) => {
    const buffer = useRef('');
    const lastKeyTime = useRef(0);
    const savedCallback = useRef(onScan);

    useEffect(() => {
        savedCallback.current = onScan;
    }, [onScan]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            const currentTime = Date.now();
            if (currentTime - lastKeyTime.current > 50) {
                buffer.current = '';
            }
            lastKeyTime.current = currentTime;

            if (e.key === 'Enter') {
                if (buffer.current.length > 5) {
                    savedCallback.current(buffer.current);
                    buffer.current = '';
                }
            } else if (e.key.length === 1) {
                buffer.current += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []); // Empty dependency array
};
