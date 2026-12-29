'use client'

import { ButtonHTMLAttributes } from 'react';
import Link from 'next/link';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    isLoading?: boolean;
    href?: string;
    size?: ButtonSize;
}

const variantStyles: Record<ButtonVariant, string> = {
    primary: 'bg-garden text-white hover:bg-spruce active:bg-spruce',
    secondary: 'bg-garden text-white hover:bg-spruce active:bg-spruce',
    outline: 'border-2 border-garden text-garden hover:bg-garden hover:text-white active:bg-garden active:text-white',
    ghost: 'text-dark-green hover:text-garden active:text-garden'
};

const sizeStyles: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg'
};

export default function Button({ 
    variant = 'primary', 
    className = '', 
    isLoading = false,
    href,
    size = 'md',
    children,
    ...props 
}: ButtonProps) {
    const buttonClassName = `
        inline-flex items-center justify-center gap-2
        rounded-lg font-medium
        transition-colors duration-200
        disabled:opacity-50 disabled:cursor-not-allowed
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${className}
    `;

    if (href) {
        return (
            <Link href={href} className={buttonClassName}>
                {isLoading ? (
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                    children
                )}
            </Link>
        );
    }

    return (
        <button
            className={buttonClassName}
            disabled={isLoading}
            {...props}
        >
            {isLoading ? (
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
                children
            )}
        </button>
    );
}