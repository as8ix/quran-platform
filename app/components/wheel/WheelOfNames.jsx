'use client';

import { useState, useRef, useEffect } from 'react';

export default function WheelOfNames({ students, onWin }) {
    const [isSpinning, setIsSpinning] = useState(false);
    const [rotation, setRotation] = useState(0);
    const wheelRef = useRef(null);

    const [isMuted, setIsMuted] = useState(false);
    const audioCtxRef = useRef(null);

    useEffect(() => {
        const initAudio = () => {
            if (!audioCtxRef.current && !isMuted) {
                audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
            }
        };
        window.addEventListener('click', initAudio, { once: true });
        window.addEventListener('touchstart', initAudio, { once: true });
        return () => {
            window.removeEventListener('click', initAudio);
            window.removeEventListener('touchstart', initAudio);
        };
    }, [isMuted]);

    const playTick = () => {
        if (isMuted || !audioCtxRef.current) return;
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();
        
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        // Very soft, subtle click
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.03, ctx.currentTime + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.02);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start();
        osc.stop(ctx.currentTime + 0.02);
    };

    const playWinSound = () => {
        if (isMuted || !audioCtxRef.current) return;
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();

        // Soft, magical chime
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.value = freq;
            
            const startTime = ctx.currentTime + i * 0.08;
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.1, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.5);
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start(startTime);
            osc.stop(startTime + 1.5);
        });
    };

    // Sync tick sound with actual wheel rotation
    useEffect(() => {
        if (!isSpinning || students.length === 0) return;
        
        let animationFrameId;
        let lastAngle = null;
        const segmentAngle = 360 / students.length;
        
        const checkRotation = () => {
            if (wheelRef.current) {
                const st = window.getComputedStyle(wheelRef.current);
                const tr = st.getPropertyValue("transform");
                
                if (tr !== 'none') {
                    const values = tr.split('(')[1].split(')')[0].split(',');
                    const a = parseFloat(values[0]);
                    const b = parseFloat(values[1]);
                    let angle = Math.round(Math.atan2(b, a) * (180 / Math.PI));
                    if (angle < 0) angle += 360;
                    
                    if (lastAngle !== null) {
                        let diff = angle - lastAngle;
                        if (diff < -180) diff += 360; // Handle 360 -> 0 wrap
                        
                        if (diff > 0) {
                            const currentSegment = Math.floor(angle / segmentAngle);
                            const prevSegment = Math.floor(lastAngle / segmentAngle);
                            
                            // If we crossed a segment boundary, play a tick!
                            // Because angle wraps at 360, 359->0 means currentSegment is 0, prev is max. 
                            if (currentSegment !== prevSegment) {
                                playTick();
                            }
                        }
                    }
                    lastAngle = angle;
                }
            }
            animationFrameId = requestAnimationFrame(checkRotation);
        };
        
        animationFrameId = requestAnimationFrame(checkRotation);
        return () => cancelAnimationFrame(animationFrameId);
    }, [isSpinning, students.length, isMuted]); // Depend on isMuted so it updates tick logic if toggled

    const spin = () => {
        if (isSpinning || students.length === 0) return;
        setIsSpinning(true);

        const segments = students.length;
        const segmentAngle = 360 / segments;
        const fullSpins = Math.floor(Math.random() * 6 + 5); // 5–10
        const winningIndex = Math.floor(Math.random() * segments);
        const stopAngle = 360 - (winningIndex * segmentAngle) - (segmentAngle / 2);
        const variance = (Math.random() - 0.5) * (segmentAngle * 0.8);
        const totalRotation = rotation + (fullSpins * 360) + stopAngle + variance - (rotation % 360);

        setRotation(totalRotation);

        const spinDuration = 6000; // Fixed 6 seconds to match CSS transitionDuration

        setTimeout(() => {
            setIsSpinning(false);
            playWinSound();
            onWin(students[winningIndex]);
        }, spinDuration);
    };

    const colors = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316'];
    const segmentAngle = 360 / Math.max(1, students.length);

    const gradientParts = students.map((_, i) => {
        const start = i * segmentAngle;
        const end = (i + 1) * segmentAngle;
        const color = colors[i % colors.length];
        return `${color} ${start}deg ${end}deg`;
    });

    const wheelBackground = students.length > 0
        ? `conic-gradient(${gradientParts.join(', ')})`
        : '#e2e8f0';

    const fontSize = students.length > 20 ? '9px' : students.length > 10 ? '11px' : '14px';

    return (
        <div className="relative flex items-center justify-center w-full max-w-[500px] mx-auto aspect-square">
            {/* Sound Toggle Button */}
            <button 
                onClick={() => setIsMuted(!isMuted)}
                className="absolute top-0 right-0 z-30 p-2 sm:p-3 bg-white dark:bg-slate-800 rounded-full shadow-md text-xl hover:scale-110 transition-transform"
                title={isMuted ? "تفعيل الصوت" : "كتم الصوت"}
            >
                {isMuted ? '🔇' : '🔊'}
            </button>

            {/* Pointer */}
            <div className="absolute top-[-20px] left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[15px] border-l-transparent border-r-[15px] border-r-transparent border-t-[30px] border-t-rose-500 drop-shadow-md" />

            {/* Wheel */}
            <div
                className="relative w-full h-full rounded-full border-[8px] border-slate-100 dark:border-slate-800 shadow-2xl overflow-hidden"
                style={{ boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25), inset 0 0 20px rgba(0,0,0,0.1)' }}
            >
                {/* Rotating layer — background + names */}
                <div
                    ref={wheelRef}
                    className="w-full h-full rounded-full relative"
                    style={{
                        background: wheelBackground,
                        transform: `rotate(${rotation}deg)`,
                        transition: isSpinning ? 'transform cubic-bezier(0.1, 0.7, 0.1, 1)' : 'none',
                        transitionDuration: isSpinning ? '6s' : '0s',
                    }}
                >
                    {students.map((student, index) => {
                        const textAngle = index * segmentAngle + segmentAngle / 2;
                        return (
                            <div
                                key={student.id}
                                className="absolute origin-left"
                                style={{
                                    left: '50%',
                                    top: 'calc(50% - 14px)',
                                    height: '28px',
                                    // Width: from center (0%) to near the rim (~45%)
                                    // The name is RIGHT-aligned, so it sits close to the rim end
                                    width: '44%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    // In RTL page: flex-start = physical RIGHT = outer rim ✓
                                    justifyContent: 'flex-start',
                                    paddingLeft: '8px',
                                    transform: `rotate(${textAngle - 90}deg)`,
                                }}
                            >
                                <span
                                    className="font-black text-white whitespace-nowrap overflow-hidden text-ellipsis"
                                    style={{
                                        fontFamily: "'Tajawal', sans-serif",
                                        fontSize,
                                        textShadow: '0 1px 3px rgba(0,0,0,0.5)',
                                        maxWidth: '90%',
                                        direction: 'rtl',
                                    }}
                                >
                                    {student.name.split(' ').slice(0, 2).join(' ')}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {/* Center spin button */}
                <button
                    onClick={spin}
                    disabled={isSpinning || students.length === 0}
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26%] h-[26%] bg-white dark:bg-slate-900 rounded-full shadow-[0_0_20px_rgba(0,0,0,0.3)] z-10 flex items-center justify-center border-4 border-slate-100 dark:border-slate-800 hover:scale-105 active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                    <span
                        className="font-black text-slate-800 dark:text-white group-hover:text-indigo-500 transition-colors"
                        style={{ fontFamily: "'Tajawal', sans-serif", fontSize: '15px' }}
                    >
                        دور!
                    </span>
                </button>
            </div>

            {students.length === 0 && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm rounded-full">
                    <p className="font-bold text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-800/80 px-4 py-2 rounded-xl"
                        style={{ fontFamily: "'Tajawal', sans-serif" }}>
                        أضف طلاباً لتدوير العجلة
                    </p>
                </div>
            )}
        </div>
    );
}
