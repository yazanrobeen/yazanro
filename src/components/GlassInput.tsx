/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id?: string;
  className?: string;
  label?: string;
  error?: string;
}

export const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(({
  id,
  className = "",
  label,
  error,
  ...props
}, ref) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label className="text-xs font-semibold text-slate-700 px-1">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        className={`
          w-full 
          bg-slate-100/50 
          hover:bg-slate-100/80 
          border border-slate-200/60 
          rounded-xl 
          px-4 py-2.5 
          text-sm 
          text-slate-800 
          outline-none 
          placeholder:text-slate-400 
          shadow-[inset_1px_1px_3px_rgba(45,106,79,0.03)] 
          focus:bg-white 
          focus:border-blue-500/60 
          focus:shadow-[0_0_12px_rgba(45,106,79,0.08)] 
          transition-all 
          duration-200 
          ${error ? "border-rose-400/80 focus:border-rose-400/80 focus:shadow-[0_0_8px_rgba(244,63,94,0.15)]" : ""} 
          ${className}
        `}
        {...props}
      />
      {error && (
        <span className="text-xs font-medium text-rose-600 px-1 mt-0.5">
          {error}
        </span>
      )}
    </div>
  );
});

GlassInput.displayName = "GlassInput";
