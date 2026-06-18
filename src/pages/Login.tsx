/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassInput } from "../components/GlassInput";
import { GlassButton } from "../components/GlassButton";
import { Lock, User, Globe, Activity } from "lucide-react";

export const Login: React.FC = () => {
  const { login } = usePos();
  const { t, language, setLanguage } = useLanguage();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorFlag, setErrorFlag] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = login(username.trim(), password);
    if (!success) {
      setErrorFlag(true);
    } else {
      setErrorFlag(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-200 via-zinc-100 to-blue-50 relative p-4 overflow-hidden">
      {/* Dynamic ambient floating glowing circular backdrops */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-300/25 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-emerald-200/25 rounded-full blur-3xl pointer-events-none" />

      {/* Language toggle badge on top-right */}
      <div className="absolute top-6 right-6 z-10">
        <GlassButton
          id="lang-toggle-btn"
          onClick={() => setLanguage(language === "ar" ? "en" : "ar")}
          className="flex items-center gap-2 font-semibold !px-4 !py-2 hover:scale-105 active:scale-95"
        >
          <Globe className="w-4 h-4 text-slate-500" />
          <span>{language === "ar" ? "English" : "العربية"}</span>
        </GlassButton>
      </div>

      <div className="w-full max-w-md z-15">
        <GlassCard id="login-container-card" hoverEffect={false} className="border-white/60 p-8 shadow-[12px_12px_32px_rgba(163,177,198,0.25),-12px_-12px_32px_rgba(255,255,255,0.9)]">
          
          {/* Logo Brand Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/60 border border-white/80 shadow-[inset_-2px_-2px_4px_rgba(255,255,255,0.9),4px_4px_8px_rgba(0,0,0,0.03)] mb-4 animate-pulse">
              <Activity className="w-8 h-8 text-blue-500" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
              {t("appName")}
            </h1>
            <p className="text-xs font-medium text-slate-500 mt-1.5">
              {t("loginSubtitle")}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="relative">
              <GlassInput
                id="username-input"
                label={t("username")}
                placeholder="e.g. admin"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setErrorFlag(false);
                }}
                required
              />
              <User className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
            </div>

            <div className="relative">
              <GlassInput
                id="password-input"
                type="password"
                label={t("password")}
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorFlag(false);
                }}
                required
              />
              <Lock className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
            </div>

            {errorFlag && (
              <div id="login-error-toast" className="bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-lg p-3 text-center">
                ⚠️ {t("loginError")}
              </div>
            )}

            <GlassButton
              id="login-submit-btn"
              type="submit"
              variant="primary"
              fullWidth
              className="mt-2 text-base font-semibold py-3 hover:scale-[1.02] shadow-[6px_6px_16px_rgba(59,130,246,0.3)] duration-300"
            >
              {t("loginBtn")}
            </GlassButton>
          </form>

          {/* Bottom helper credentials card */}
          <div className="mt-8 pt-6 border-t border-slate-200/40 text-center">
            <span className="inline-block bg-slate-100/60 border border-slate-200/50 rounded-lg px-4 py-1.5 text-xs text-slate-500 font-medium">
              ℹ️ {t("demoCredentials")}
            </span>
          </div>

        </GlassCard>
      </div>
    </div>
  );
};
