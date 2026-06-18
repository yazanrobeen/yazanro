/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  id?: string;
  className?: string;
  hoverEffect?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({ 
  children, 
  id, 
  className = "", 
  hoverEffect = true,
  ...props 
}) => {
  return (
    <div
      id={id}
      className={`
        bg-white/70 
        backdrop-blur-xl 
        border border-emerald-500/10 
        rounded-2xl 
        p-5 
        shadow-[0_8px_30px_rgb(45,106,79,0.03),0_1px_3px_rgba(45,106,79,0.02)]
        ${hoverEffect ? "hover:shadow-[0_12px_40px_rgb(45,106,79,0.06)] hover:bg-white/80" : ""} 
        transition-all 
        duration-300 
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
};
