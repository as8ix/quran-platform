'use client';

import { useState } from 'react';

/**
 * Btn — زر ذكي يتكفل تلقائياً بـ loading state
 *
 * الاستخدام:
 *   <Btn onClick={asyncFn} className="...">نص الزر</Btn>
 *
 * - إذا onClick ترجع Promise → يظهر spinner وتصير disabled تلقائياً
 * - إذا onClick عادية → يتصرف مثل <button> عادي
 */
export default function Btn({
    onClick,
    children,
    className = '',
    disabled = false,
    type = 'button',
    loadingText,
    ...props
}) {
    const [isLoading, setIsLoading] = useState(false);

    const handleClick = async (e) => {
        if (!onClick || isLoading || disabled) return;

        const result = onClick(e);

        // فقط إذا ترجع Promise نشغّل loading state
        if (result instanceof Promise) {
            setIsLoading(true);
            try {
                await result;
            } finally {
                setIsLoading(false);
            }
        }
    };

    const isDisabled = disabled || isLoading;

    return (
        <button
            type={type}
            onClick={handleClick}
            disabled={isDisabled}
            className={className}
            {...props}
        >
            {isLoading ? (
                <span className="inline-flex items-center justify-center gap-2">
                    <svg
                        className="animate-spin h-4 w-4 shrink-0"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                    >
                        <circle
                            className="opacity-25"
                            cx="12" cy="12" r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                        />
                        <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                    </svg>
                    {loadingText || children}
                </span>
            ) : (
                children
            )}
        </button>
    );
}
