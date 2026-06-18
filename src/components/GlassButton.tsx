/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  id?: string;
  variant?: "primary" | "secondary" | "success" | "danger" | "warning";
  className?: string;
  fullWidth?: boolean;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  id,
  variant = "secondary",
  className = "",
  fullWidth = false,
  type = "button",
  ...props
}) => {
  const baseStyle = `
    inline-flex items-center justify-center 
    px-5 py-2.5 
    rounded-xl 
    font-medium 
    text-sm 
    transition-all 
    duration-200 
    select-none 
    outline-none
    cursor-pointer
    active:scale-95
  `;

  const variantStyles = {
    primary: `
      bg-gradient-to-r from-blue-600/90 to-blue-500/90 
      hover:from-blue-600 hover:to-blue-500
      text-white 
      border border-blue-500/20 
      shadow-[0_4px_14px_rgba(45,106,79,0.15)] 
      hover:shadow-[0_6px_20px_rgba(45,106,79,0.25)]
    `,
    success: `
      bg-gradient-to-r from-emerald-600/90 to-emerald-500/90 
      hover:from-emerald-600 hover:to-emerald-500
      text-white 
      border border-emerald-500/20 
      shadow-[0_4px_14px_rgba(49,87,44,0.15)]
      hover:shadow-[0_6px_20px_rgba(49,87,44,0.25)]
    `,
    danger: `
      bg-gradient-to-r from-rose-600/90 to-rose-500/90 
      hover:from-rose-600 hover:to-rose-500
      text-white 
      border border-rose-500/20 
      shadow-[0_4px_14px_rgba(244,63,94,0.15)]
    `,
    warning: `
      bg-gradient-to-r from-amber-500/90 to-amber-400/90 
      hover:from-amber-500 hover:to-amber-400
      text-amber-950 
      border border-amber-500/20 
      shadow-[0_4px_14px_rgba(245,158,11,0.15)]
    `,
    secondary: `
      bg-slate-100/60
      hover:bg-slate-200/80 
      text-slate-800 
      border border-slate-200/50 
      shadow-[0_2px_8px_rgba(45,106,79,0.04)]
      hover:shadow-[0_4px_12px_rgba(45,106,79,0.08)]
    `
  };

  return (
    <button
      id={id}
      type={type}
      className={`
        ${baseStyle} 
        ${variantStyles[variant]} 
        ${fullWidth ? "w-full" : ""} 
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
};
