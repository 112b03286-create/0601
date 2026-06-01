/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  User, 
  Activity, 
  Stethoscope, 
  Heart, 
  Database, 
  ChevronRight,
  ShieldAlert,
  ArrowRight
} from "lucide-react";
import PatientPortal from "./components/PatientPortal";
import StaffPortal from "./components/StaffPortal";

export default function App() {
  const [mode, setMode] = useState<"landing" | "patient" | "staff">("landing");

  // Read URL query parameters on mount to fulfill ?mode=staff / ?mode=patient requirements
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    if (modeParam === "staff") {
      setMode("staff");
    } else if (modeParam === "patient") {
      setMode("patient");
    } else {
      setMode("landing");
    }
  }, []);

  // Update query parameters when mode changes to persist URL navigations
  const handleSetMode = (targetMode: "landing" | "patient" | "staff") => {
    setMode(targetMode);
    const newUrl = new URL(window.location.href);
    if (targetMode === "landing") {
      newUrl.searchParams.delete("mode");
    } else {
      newUrl.searchParams.set("mode", targetMode);
    }
    window.history.pushState({}, "", newUrl.toString());
  };

  return (
    <div className="min-h-screen bg-stone-neutral text-[#2D3436] transition-colors duration-500 font-sans" id="carebridge-root">
      
      {/* Universal Floating Clinic Navigation Bar */}
      <nav className="border-b bg-white/80 border-olive-200/40 text-slate-800 backdrop-blur-md sticky top-0 z-50 transition-all shadow-sm" id="g-navbar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo brand and return-to-index */}
          <div 
            onClick={() => handleSetMode("landing")}
            className="flex items-center space-x-2.5 cursor-pointer hover:opacity-90 select-none"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-olive-500 to-olive-600 flex items-center justify-center text-white shadow shadow-olive-500/10">
              <Heart className="w-5 h-5 fill-white/10" />
            </div>
            <div>
              <span className="font-serif font-semibold text-xl tracking-tight text-olive-500">CareBridge</span>
              <span className="text-[9px] uppercase font-mono block tracking-wider leading-none text-olive-600/70 font-bold">FHIR Clinic Portals</span>
            </div>
          </div>

          {/* Quick toggle bar allowing testing dual synced state in same screen! */}
          <div className="flex items-center space-x-2 bg-olive-100/50 p-1 rounded-full border border-olive-200/30" id="portal-controls-pills">
            <button
              onClick={() => handleSetMode("patient")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 ${
                mode === "patient"
                  ? "bg-olive-500 text-white shadow-sm"
                  : "text-[#5A5A40] hover:text-olive-700 hover:bg-olive-100/60"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">患者就醫端</span>
            </button>
            <button
              onClick={() => handleSetMode("staff")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 ${
                mode === "staff"
                  ? "bg-olive-500 text-white shadow-sm"
                  : "text-[#5A5A40] hover:text-olive-700 hover:bg-olive-100/60"
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">醫師診療端</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Container Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 animate-fade-in" id="app-main-content">
        <AnimatePresence mode="wait">
          
          {/* LANDING INDEX PORTAL SELECTION PANEL */}
          {mode === "landing" && (
            <motion.div
              key="landing-selector"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-4xl mx-auto space-y-12"
            >
              {/* Center Slogan heading */}
              <div className="text-center space-y-4 max-w-xl mx-auto mt-6">
                <span className="text-[10px] uppercase tracking-widest font-mono bg-olive-100 border border-olive-200 text-olive-700 px-3 py-1 rounded-full font-bold">
                  Taiwan Health Insurance FHIR Demo Site
                </span>
                <h1 className="text-4xl md:text-5xl font-light font-serif text-[#5A5A40] leading-tight">
                  CareBridge 遠距就醫及<br className="hidden sm:inline" /> <span className="font-semibold italic">健保卡 OCR 系統</span>
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed font-sans font-light">
                  整合個人健康保險健保卡相機 OCR 解析、手寫隱私簽章憑證。符合 HL7 FHIR 通訊就診資料框架之全端醫療示範系統。
                </p>
              </div>

              {/* Portal Selector Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
                
                {/* 1. PATIENT PORTAL CARD */}
                <div 
                  onClick={() => handleSetMode("patient")}
                  className="group bg-white rounded-[32px] border border-black/5 p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] hover:shadow-[0_12px_32px_rgba(90,90,64,0.08)] hover:border-olive-200 transition-all duration-300 cursor-pointer flex flex-col justify-between h-[360px] relative overflow-hidden"
                  id="landing-choice-patient"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-olive-50 rounded-bl-full opacity-40 transform translate-x-4 -translate-y-4 transition-transform group-hover:scale-110" />

                  <div className="space-y-6">
                    <div className="w-14 h-14 bg-olive-500/10 border border-olive-200/30 rounded-2xl flex items-center justify-center text-olive-500 group-hover:scale-105 transition-transform duration-300">
                      <User className="w-7 h-7" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold font-sans text-slate-900 flex items-center space-x-1.5">
                        <span>CareBridge 患者就醫端</span>
                        <ArrowRight className="w-5 h-5 text-olive-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </h3>
                      <p className="text-xs text-olive-500 font-mono tracking-wide uppercase opacity-75">Patient Portal / Kiosk Registration</p>
                      <p className="text-xs text-slate-500 leading-relaxed font-sans pt-2">
                        患者就診指引、手機相機拍照或拖拽健保卡相片。Gemini 3.5 雲端大模型特徵擷取及資訊 OCR 辨識，外加親筆手寫電子簽照。
                      </p>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono font-bold text-olive-500 flex items-center space-x-1 self-start">
                    <span>進入患者流程</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>

                {/* 2. CLINICIAN PORTAL CARD */}
                <div 
                  onClick={() => handleSetMode("staff")}
                  className="group bg-white rounded-[32px] border border-black/5 p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] hover:shadow-[0_12px_32px_rgba(90,90,64,0.08)] hover:border-olive-200 transition-all duration-300 cursor-pointer flex flex-col justify-between h-[360px] relative overflow-hidden text-slate-800"
                  id="landing-choice-staff"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-olive-100/45 rounded-bl-full opacity-40 transform translate-x-4 -translate-y-4 transition-transform group-hover:scale-110" />

                  <div className="space-y-6">
                    <div className="w-14 h-14 bg-olive-500/10 border border-olive-500/20 rounded-2xl flex items-center justify-center text-olive-500 group-hover:scale-105 transition-transform duration-300">
                      <Stethoscope className="w-7 h-7" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold font-sans text-slate-900 flex items-center space-x-1.5">
                        <span>CareBridge 醫師端後台</span>
                        <ArrowRight className="w-5 h-5 text-olive-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </h3>
                      <p className="text-xs text-olive-500 font-mono tracking-wide uppercase opacity-75">Clinician Desk / EHR Monitor</p>
                      <p className="text-xs text-slate-500 leading-relaxed font-sans pt-2">
                        醫護遠距門診大廳。免刷同步即時佇列列印病歷。支援視訊就診影像交互、手寫同意比對以及 Gemini AI 處方智能輔助生成。
                      </p>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono font-bold text-olive-500 flex items-center space-x-1 self-start">
                    <span>進入醫護大廳</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>

              </div>

              {/* Informative bottom card */}
              <div className="bg-white rounded-3xl border border-black/5 shadow-sm p-5 flex items-start space-x-3 text-xs text-slate-600 max-w-2xl mx-auto leading-relaxed">
                <Database className="w-5 h-5 text-olive-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-800">全端 real-time 連接機制：</p>
                  <span>
                    您可以在同一個電腦瀏覽器中，同時開啟「患者就醫端」進行拍照 OCR 註冊。新增成功後，無需手動重新整理網頁，「醫師端後台」的掛號列表就會即刻展示新增的病人！實現 100% 同步。
                  </span>
                </div>
              </div>
            </motion.div>
          )}

          {/* PATIENT APP SCREEN */}
          {mode === "patient" && (
            <motion.div
              key="patient-view"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="max-w-2xl mx-auto"
            >
              {/* Back to index choice */}
              <div className="mb-6">
                <button
                  onClick={() => handleSetMode("landing")}
                  className="text-olive-500 hover:text-olive-700 font-semibold text-xs transition-colors flex items-center space-x-1 bg-white px-4 py-2 rounded-xl border border-black/5 shadow-sm hover:shadow"
                >
                  <span>← 返回服務入口大廳</span>
                </button>
              </div>
              <PatientPortal />
            </motion.div>
          )}

          {/* CLINICIAN STAFF PORTAL SCREEN */}
          {mode === "staff" && (
            <motion.div
              key="staff-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              {/* Back to index choice */}
              <div className="mb-6">
                <button
                  onClick={() => handleSetMode("landing")}
                  className="text-olive-500 hover:text-olive-700 font-semibold text-xs transition-colors flex items-center space-x-1 bg-white px-4 py-2 rounded-xl border border-black/5 shadow-sm hover:shadow"
                >
                  <span>← 返回服務入口大廳</span>
                </button>
              </div>
              <StaffPortal />
            </motion.div>
          )}

        </AnimatePresence>
      </main>
      
      {/* Footer copyright */}
      <footer className="border-t py-6 text-center text-xs font-mono tracking-wider border-olive-200/30 text-[#2D3436]/60 bg-white/40" id="app-footer">
        CareBridge Healthcare Demo Site © {new Date().getFullYear()} | FHIR HL7 Core Taiwan Guidelines V2.0
      </footer>

    </div>
  );
}
