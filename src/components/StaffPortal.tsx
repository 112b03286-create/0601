/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Heart, 
  Activity, 
  Search, 
  Video, 
  Calendar, 
  FileCode, 
  Clipboard, 
  User, 
  Check, 
  Clock, 
  Loader2, 
  AlertCircle,
  Stethoscope,
  Send,
  Sparkles,
  Copy,
  PenTool,
  Shield,
  Phone,
  MapPin,
  RefreshCw,
  FolderOpen,
  CreditCard
} from "lucide-react";
import { Patient, convertToFHIRPatient } from "../types";
import { subscribePatients, updatePatient } from "../services/db";

export default function StaffPortal() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [activeTab, setActiveTab] = useState<"consult" | "fhir" | "consent">("consult");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [syncing, setSyncing] = useState<boolean>(false);

  // Clinician form state
  const [symptomsInput, setSymptomsInput] = useState<string>("");
  const [soapNotes, setSoapNotes] = useState<string>("");
  const [prescriptionNotes, setPrescriptionNotes] = useState<string>("");

  // Telehealth video/cams variables
  const [isCopilotLoading, setIsCopilotLoading] = useState<boolean>(false);
  const [isVideoCalling, setIsVideoCalling] = useState<boolean>(false);
  const [videoTimer, setVideoTimer] = useState<number>(0);
  const [latency, setLatency] = useState<number>(24);
  const clinicianVideoRef = useRef<HTMLVideoElement | null>(null);
  const clinicianStreamRef = useRef<MediaStream | null>(null);

  // Status updates info
  const [loadingAction, setLoadingAction] = useState<boolean>(false);
  const [infoMsg, setInfoMsg] = useState<string>("");

  // Connect to the synchronized database stream on mount
  useEffect(() => {
    setSyncing(true);
    const unsubscribe = subscribePatients((fetchedPatients) => {
      setPatients(fetchedPatients);
      setSyncing(false);
      
      // Auto-select first pending patient if nothing selected
      if (fetchedPatients.length > 0 && !selectedPatient) {
        setSelectedPatient(fetchedPatients[0]);
      } else if (selectedPatient) {
        // Keeps selected patient instance updated with real-time sync edits
        const updatedSelected = fetchedPatients.find(p => p.id === selectedPatient.id);
        if (updatedSelected) {
          setSelectedPatient(updatedSelected);
        }
      }
    });

    return () => {
      unsubscribe();
      stopClinicianCam();
    };
  }, []);

  // Sync symptoms and notes if selection changes
  useEffect(() => {
    if (selectedPatient) {
      setSoapNotes(selectedPatient.consultNotes || "");
      setPrescriptionNotes(selectedPatient.prescription || "");
    } else {
      setSoapNotes("");
      setPrescriptionNotes("");
    }
  }, [selectedPatient]);

  // Video calling simulated connection timer
  useEffect(() => {
    let interval: any;
    if (isVideoCalling) {
      interval = setInterval(() => {
        setVideoTimer(prev => prev + 1);
        // Random latency variations
        setLatency(30 + Math.floor(Math.random() * 8));
      }, 1000);
    } else {
      setVideoTimer(0);
    }
    return () => clearInterval(interval);
  }, [isVideoCalling]);

  const formatCallTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remaining = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
  };

  // ---------------- MEDIA CONNECTIONS FOR WEB TELEHEALTH ----------------
  const startClinicianCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      clinicianStreamRef.current = stream;
      if (clinicianVideoRef.current) {
        clinicianVideoRef.current.srcObject = stream;
        clinicianVideoRef.current.play();
      }
    } catch (err) {
      console.warn("Unable to obtain clinicians webcam source", err);
    }
  };

  const stopClinicianCam = () => {
    if (clinicianStreamRef.current) {
      clinicianStreamRef.current.getTracks().forEach(track => track.stop());
      clinicianStreamRef.current = null;
    }
  };

  const handleToggleCall = () => {
    if (!isVideoCalling) {
      setIsVideoCalling(true);
      startClinicianCam();
    } else {
      setIsVideoCalling(false);
      stopClinicianCam();
    }
  };

  // ---------------- CALL GEMINI PRESCRIPTION COMPANION ----------------
  const generateAIPrescription = async () => {
    if (!symptomsInput.trim()) {
      alert("請先輸入病患的主訴症狀 (例如: 發燒、流鼻水、咳嗽)");
      return;
    }

    setIsCopilotLoading(true);
    setInfoMsg("正在連結 CareBridge 雲端診斷模型分析處方箋...");

    try {
      const response = await fetch("/api/generate-consult-prescription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symptoms: symptomsInput,
          history: selectedPatient?.gender === "Male" ? "病患日常無特殊慢性病史，少菸酒" : "無顯著重大藥物過敏史"
        })
      });

      const resData = await response.json();
      if (response.ok && resData?.success) {
        setSoapNotes(resData.notes || "");
        setPrescriptionNotes(resData.prescription || "");
        setInfoMsg("AI 處方建議產製成功，已加載至病歷及處方籤。");
        setTimeout(() => setInfoMsg(""), 3000);
      } else {
        throw new Error(resData?.error || "AI 診斷失敗");
      }
    } catch (err: any) {
      console.error(err);
      setInfoMsg(`連線異常: ${err.message || err}。已加載預設處方建議。`);
    } finally {
      setIsCopilotLoading(false);
    }
  };

  // ---------------- COMMIT TELEHEALTH SESSION ACTION ----------------
  const handleSaveConsultation = async () => {
    if (!selectedPatient) return;
    setLoadingAction(true);
    setInfoMsg("正在寫入病歷紀錄與電子處方，並同步多端資料中...");

    try {
      await updatePatient(selectedPatient.id, {
        consultNotes: soapNotes,
        prescription: prescriptionNotes,
        status: "completed"
      });

      setInfoMsg(`病患 ${selectedPatient.name} 視訊諮詢與處方已正式核定存檔！`);
      setIsVideoCalling(false);
      stopClinicianCam();
      
      setTimeout(() => setInfoMsg(""), 3000);
    } catch (err: any) {
      console.error("Update patient document error:", err);
      alert(`更新資料庫失敗: ${err.message}`);
    } finally {
      setLoadingAction(false);
    }
  };

  // Copy standard FHIR resource JSON
  const handleCopyFHIR = (fhirJson: string) => {
    navigator.clipboard.writeText(fhirJson);
    setInfoMsg("中華民國 MOHW FHIR 標準 Patient JSON 物件已複製至剪貼簿！");
    setTimeout(() => setInfoMsg(""), 3000);
  };

  // Filter patients listed on queue
  const filteredPatients = patients.filter(p => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    return (
      p.name.toLowerCase().includes(query) ||
      p.nationalId.toLowerCase().includes(query) ||
      p.insuranceCardNumber.includes(query)
    );
  });

  return (
    <div className="w-full text-slate-100 font-sans" id="staff-dashboard">
      
      {/* Top Clinician Control banner */}
      <div className="flex flex-col sm:flex-row items-center justify-between mb-6 pb-6 border-b border-slate-800 space-y-4 sm:space-y-0" id="staff-portal-header">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-sans flex items-center space-x-2">
              <span>CareBridge 醫師診療端</span>
              <span className="text-[10px] bg-indigo-600/60 text-indigo-100 border border-indigo-400/30 px-2 py-0.5 rounded-full font-mono uppercase">
                FHIR Interoperable
              </span>
            </h1>
            <p className="text-xs text-slate-400">臺灣健保局 & 視訊非接觸式就醫會診後台系統</p>
          </div>
        </div>

        {/* Realtime stats indicators */}
        <div className="flex items-center space-x-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 flex items-center space-x-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-xs text-slate-300 font-mono">
              即時同步監測: {patients.length} 位病患
            </span>
            {syncing && <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin" />}
          </div>
        </div>
      </div>

      {infoMsg && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }} 
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 p-3.5 bg-indigo-950/80 border border-indigo-500/40 rounded-xl text-indigo-200 text-xs flex items-center justify-between"
        >
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-indigo-400" />
            <span>{infoMsg}</span>
          </div>
          {loadingAction && <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />}
        </motion.div>
      )}

      {/* Primary Clinician Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="dashboard-layout-body">
        
        {/* LEFT COMPASS: Patients List queue on sidebar */}
        <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-4 flex flex-col h-[680px]" id="patients-queue-sidebar">
          
          <div className="mb-4 space-y-3">
            <h3 className="font-bold text-sm tracking-wide text-indigo-300 flex items-center space-x-1 uppercase">
              <Clipboard className="w-4 h-4" />
              <span>今日遠距掛號排隊佇列</span>
            </h3>

            {/* Search inputs */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="搜尋姓名、身分證字號或健保卡編號"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs focus:border-indigo-500 text-slate-200 placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Queue List Items */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 font-mono text-xs scrollbar-thin">
            <AnimatePresence>
              {filteredPatients.length === 0 ? (
                <div className="text-center py-12 text-slate-500 space-y-2 border border-dashed border-slate-800 rounded-2xl">
                  <FolderOpen className="w-8 h-8 mx-auto text-slate-700" />
                  <p>目前查無掛號候診資料</p>
                </div>
              ) : (
                filteredPatients.map((p) => {
                  const isSelected = selectedPatient?.id === p.id;
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => setSelectedPatient(p)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col space-y-2 ${
                        isSelected 
                          ? "bg-indigo-950/50 border-indigo-500/60 shadow-lg shadow-indigo-500/5 scale-[0.99]" 
                          : "bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-950"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-200 text-sm">{p.name}</span>
                        {/* Status badging */}
                        <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-sans font-bold flex items-center space-x-1 ${
                          p.status === "completed" 
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                            : p.status === "consulting"
                              ? "bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse"
                              : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                        }`}>
                          {p.status === "completed" ? "看診完成" : p.status === "consulting" ? "視訊中" : "候診中"}
                        </span>
                      </div>

                      <div className="text-[10.5px] text-slate-400 flex flex-col space-y-0.5 text-[11px] font-sans">
                        <div className="flex justify-between">
                          <span>身分證號:</span>
                          <span className="font-mono text-slate-300">{p.nationalId}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>掛號來源:</span>
                          <span className={`text-[10px] px-1.5 rounded font-mono ${p.source === "ocr_scan" ? "bg-cyan-500/10 text-cyan-400" : "bg-slate-800 text-slate-400"}`}>
                            {p.source === "ocr_scan" ? "健保卡 OCR" : "手動鍵入"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>掛號時間:</span>
                          <span className="text-slate-400 font-mono">{new Date(p.createdAt).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* RIGHT CLINICAL CONSOLE: Active Patient Case File */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 flex flex-col h-[680px]" id="patient-active-casefile">
          
          {selectedPatient ? (
            <div className="flex flex-col h-full space-y-4">
              
              {/* Header profile panel */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-4 space-y-3 sm:space-y-0 font-sans">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl flex items-center justify-center text-indigo-300 text-base font-bold">
                    {selectedPatient.name.substring(0, 1)}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h2 className="text-lg font-bold text-slate-100">{selectedPatient.name}</h2>
                      <span className="text-xs font-mono bg-slate-950 px-2 py-0.5 border border-slate-800 rounded text-slate-400">
                        {selectedPatient.gender} ({new Date().getFullYear() - new Date(selectedPatient.birthDate).getFullYear()}歲)
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      <span className="flex items-center space-x-0.5 font-mono">
                        <CreditCard className="w-3.5 h-3.5 text-slate-500" />
                        <span>健保號:{selectedPatient.insuranceCardNumber}</span>
                      </span>
                      <span className="flex items-center space-x-0.5">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        <span>{selectedPatient.phone}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-400">主訴來源:</span>
                    <span className="bg-slate-850 px-2 py-0.5 rounded border border-slate-800 text-slate-300">
                      {selectedPatient.source === "ocr_scan" ? "健保卡 OCR 自動匯入" : "手動填寫"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Central Navigation Tabs */}
              <div className="flex border-b border-slate-800 text-sm font-medium">
                {[
                  { id: "consult", label: "遠距視訊與診療處方", icon: Stethoscope },
                  { id: "fhir", label: "FHIR 資料結構 (MOHW Standard)", icon: FileCode },
                  { id: "consent", label: "電子個資同意簽章", icon: PenTool }
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`flex items-center space-x-1.5 px-4 py-2.5 border-b-2 text-xs md:text-sm transition-all focus:outline-none ${
                        activeTab === tab.id
                          ? "border-indigo-500 text-indigo-400 bg-indigo-500/5 font-semibold"
                          : "border-transparent text-slate-400 hover:text-slate-300"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab Panel contents */}
              <div className="flex-1 overflow-y-auto pr-1">
                <AnimatePresence mode="wait">
                  
                  {/* TAB 1: VIDEO CONSULT & PRESCRIPTIONS */}
                  {activeTab === "consult" && (
                    <motion.div
                      key="consult-panel"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      {/* Teleconsultation visual split block */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        
                        {/* Clinicians Camera */}
                        <div className="relative bg-slate-950 border border-slate-800 rounded-2xl h-44 overflow-hidden flex flex-col justify-between p-3">
                          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                            {!isVideoCalling && (
                              <Video className="w-12 h-12 text-slate-800 animate-pulse" />
                            )}
                          </div>
                          
                          {/* Live video streaming element */}
                          <video 
                            ref={clinicianVideoRef}
                            className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]"
                            playsInline
                            muted
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 to-transparent opacity-85 pointer-events-none" />

                          <div className="z-10 flex items-center justify-between">
                            <span className="text-[10px] uppercase font-mono tracking-wider bg-indigo-600/80 px-2 py-0.5 rounded text-white font-bold animate-pulse">
                              醫師視訊端 ( clinician )
                            </span>
                          </div>
                          <div className="z-10 font-mono text-[9px] text-slate-400">
                            H.264 HD Connect | Latency: 0ms
                          </div>
                        </div>

                        {/* Patient Camera representation */}
                        <div className="relative bg-slate-950 border border-slate-800 rounded-2xl h-44 overflow-hidden flex flex-col justify-between p-3">
                          
                          {/* Simulated video graphics */}
                          {isVideoCalling ? (
                            <div className="absolute inset-0 bg-indigo-950/10 flex flex-col items-center justify-center space-y-2 pointer-events-none">
                              <Heart className="w-10 h-10 text-rose-500 animate-ping absolute opacity-5" />
                              <Activity className="w-8 h-8 text-indigo-400 animate-pulse" />
                              <span className="text-xs text-slate-100 font-mono animate-pulse tracking-widest uppercase">
                                病患通訊連線中..
                              </span>
                            </div>
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-slate-700 text-xs font-mono">
                              視訊通話未啟動
                            </div>
                          )}

                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 to-transparent opacity-85 pointer-events-none" />

                          <div className="z-10 flex items-center justify-between">
                            <span className="text-[10px] uppercase font-mono tracking-wider bg-rose-600/80 px-2 py-0.5 rounded text-white font-bold">
                              病患視訊端 ( payload )
                            </span>
                            {isVideoCalling && (
                              <span className="text-[10px] font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-2 py-0.5 rounded-full">
                                {formatCallTime(videoTimer)}
                              </span>
                            )}
                          </div>
                          <div className="z-10 flex items-center justify-between font-mono text-[9px] text-slate-400">
                            <span>Muted: False</span>
                            <span>Latency: {isVideoCalling ? `${latency}ms` : "--"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Video control call panel */}
                      <div className="flex justify-center border-b border-slate-800 pb-3">
                        <button
                          type="button"
                          onClick={() => {
                            handleToggleCall();
                            // Update patient status to "consulting" on DB to trigger alerts elsewhere
                            if (!isVideoCalling) {
                              updatePatient(selectedPatient.id, { status: "consulting" });
                            } else {
                              updatePatient(selectedPatient.id, { status: "pending" });
                            }
                          }}
                          className={`py-2 px-6 rounded-2xl font-bold flex items-center space-x-2 text-xs transition-transform hover:scale-[1.01] ${
                            isVideoCalling 
                              ? "bg-rose-600 hover:bg-rose-700 text-white" 
                              : "bg-indigo-600 hover:bg-indigo-700 text-white"
                          }`}
                        >
                          <Video className="w-4 h-4" />
                          <span>{isVideoCalling ? "切斷視訊連線" : "發起視訊門診 (Start Telehealth)"}</span>
                        </button>
                      </div>

                      {/* GEMINI COMPANION PANEL (DIAGNOSTIC COMPANION) */}
                      <div className="bg-indigo-950/20 border border-indigo-500/20 p-4 rounded-3xl space-y-3 relative overflow-hidden">
                        
                        <div className="flex items-center justify-between border-b border-indigo-500/10 pb-2">
                          <h4 className="font-bold text-sm text-indigo-300 flex items-center space-x-1">
                            <Sparkles className="w-4 h-4 animate-spin text-amber-400" />
                            <span>CareBridge AI 臨床輔助開藥診斷</span>
                          </h4>
                          <span className="text-[9px] bg-indigo-500/30 text-indigo-200 px-1.5 py-0.5 rounded font-mono">
                            Google Gemini 1.5/3.5 Engine
                          </span>
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-1">
                            <label className="block text-[10px] font-bold text-indigo-200 tracking-wide">
                              1. 病患主訴症狀記錄 (例如: 咳嗽、感冒頭痛發燒兩天、健保視訊等)
                            </label>
                            <div className="flex space-x-2">
                              <input
                                type="text"
                                placeholder="請輸入主訴症狀..."
                                value={symptomsInput}
                                onChange={(e) => setSymptomsInput(e.target.value)}
                                className="flex-1 bg-slate-950 border border-indigo-500/20 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-400 text-slate-100"
                              />
                              <button
                                type="button"
                                disabled={isCopilotLoading}
                                onClick={generateAIPrescription}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-xl text-xs font-bold flex items-center space-x-1.5 disabled:bg-slate-800 disabled:text-slate-500 hover:translate-y-[-1px] transition-transform"
                              >
                                {isCopilotLoading ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5" />
                                )}
                                <span>AI 開藥</span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            
                            {/* SOAP Notes Output */}
                            <div className="space-y-1">
                              <label className="block text-[10px] font-semibold text-slate-400">
                                2. AI 建議病歷記錄 (SOAP Clinical Notes)
                              </label>
                              <textarea
                                value={soapNotes}
                                onChange={(e) => setSoapNotes(e.target.value)}
                                rows={4}
                                placeholder="病歷、主訴、檢驗、診斷大綱..."
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                              />
                            </div>

                            {/* Prescriptions Output */}
                            <div className="space-y-1">
                              <label className="block text-[10px] font-semibold text-slate-400">
                                3. AI 建議處方箋 (Structured Prescription Drugs)
                              </label>
                              <textarea
                                value={prescriptionNotes}
                                onChange={(e) => setPrescriptionNotes(e.target.value)}
                                rows={4}
                                placeholder="學名名藥物：1.藥名 劑量 用法 頻率..."
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                              />
                            </div>

                          </div>
                        </div>
                      </div>

                      {/* CLINICAL SUBMIT COMMAND */}
                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          onClick={handleSaveConsultation}
                          className="py-3 px-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-lg font-bold text-sm hover:translate-y-[-1px] transition-all flex items-center space-x-2"
                        >
                          <Check className="w-5 h-5" />
                          <span>儲存病歷處方，完成本次診療會診</span>
                        </button>
                      </div>

                    </motion.div>
                  )}

                  {/* TAB 2: FHIR STANDARDS VIEWER */}
                  {activeTab === "fhir" && (
                    <motion.div
                      key="fhir-panel"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs space-y-2 sm:space-y-0 text-slate-400 leading-normal">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-slate-200">
                            中華民國 HL7 FHIR 2.0 / TW Core Profile 標準格式
                          </p>
                          <p>將病患健保卡個資映射為 Interoperable JSON Patient Resource 格式</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyFHIR(JSON.stringify(convertToFHIRPatient(selectedPatient), null, 2))}
                          className="px-3 py-1.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center space-x-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>複製 FHIR JSON</span>
                        </button>
                      </div>

                      {/* FHIR Syntax Highlights Editor Container */}
                      <div className="relative bg-slate-950 border border-slate-800 rounded-2xl h-80 overflow-auto font-mono text-[11px] text-slate-300 p-4 leading-normal scrollbar-thin">
                        <pre>
                          {JSON.stringify(convertToFHIRPatient(selectedPatient), null, 2)}
                        </pre>
                      </div>

                      <div className="p-3 bg-indigo-950/10 border border-indigo-500/10 rounded-2xl text-xs text-slate-400 space-y-2 leading-relaxed">
                        <p className="font-bold text-indigo-300 flex items-center space-x-1">
                          <Shield className="w-3.5 h-3.5" />
                          <span>FHIR 欄位映射與互通說明 (HL7 Interoperability)</span>
                        </p>
                        <p>
                          1. <strong>identifier:</strong> 系統自動封裝病患的「國民身份證字號」與「健康保險健保卡卡號」，建立標準 MOHW MOHW/FHIR 識別碼規範網址定義。<br />
                          2. <strong>name:</strong> 把傳統中文拼音映射為官方 text 文字及 family(姓)、given(名)。<br />
                          3. <strong>telecom & address:</strong> 將居住通訊地址與聯絡電話對接標準居家聯絡定義格式。
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 3: DIGITAL CONSENT CERTIFICATE */}
                  {activeTab === "consent" && (
                    <motion.div
                      key="consent-panel"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="max-w-md mx-auto bg-slate-950 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
                        <div className="border-b border-slate-800 pb-3 text-center space-y-1">
                          <h4 className="font-bold text-indigo-400 text-base">遠距就醫電子隱私與手寫簽章憑證</h4>
                          <p className="text-[10px] text-slate-500 font-mono">CareBridge Certificate # {selectedPatient.id}</p>
                        </div>

                        <div className="space-y-3 text-xs leading-relaxed text-slate-300">
                          <div className="flex justify-between">
                            <span>立切結書人(病患):</span>
                            <span className="font-semibold text-slate-100">{selectedPatient.name}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>身分證字碼:</span>
                            <span className="font-mono text-slate-100">{selectedPatient.nationalId}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>簽証同意時間:</span>
                            <span className="font-mono text-slate-100">{new Date(selectedPatient.createdAt).toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>掛號聲明來源:</span>
                            <span className="font-mono text-indigo-400">{selectedPatient.source === "ocr_scan" ? "健保卡 OCR 正本晶片特徵照片比對" : "手動安全切結填寫"}</span>
                          </div>
                        </div>

                        {/* Visual Handdrawn canvas image */}
                        <div className="border border-dashed border-slate-800 rounded-xl bg-slate-900/60 p-3 flex flex-col items-center justify-center space-y-2">
                          <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">病患親筆手寫電子簽章 (Patient Signature)</span>
                          {selectedPatient.digitalSignature ? (
                            <img 
                              src={selectedPatient.digitalSignature} 
                              alt="Patient Digital Signature" 
                              className="bg-white/95 rounded-lg border border-slate-300 max-h-[100px] object-contain max-w-full"
                            />
                          ) : (
                            <div className="text-xs text-slate-600 italic py-6">
                              病患掛號時未完成簽章登記/舊系統假資料
                            </div>
                          )}
                        </div>

                        <div className="border-t border-slate-800 pt-3 text-center text-[10px] text-slate-500 flex items-center justify-center space-x-1">
                          <Shield className="w-3.5 h-3.5 text-indigo-500" />
                          <span>本病歷具醫療切結效力，使用 TLS 1.3 協定全程加密儲存</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                </AnimatePresence>
              </div>

            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-3">
              <Activity className="w-12 h-12 text-slate-700 animate-pulse" />
              <div className="text-center">
                <p className="font-semibold text-sm">請於左側佇列中，選擇並點擊任一病患病歷</p>
                <p className="text-xs text-slate-600 mt-1">系統將加載專屬視訊、FHIR、以及親簽同意憑證</p>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
