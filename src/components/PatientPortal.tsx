/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Camera, 
  Upload, 
  User, 
  Calendar, 
  CreditCard, 
  CheckCircle, 
  Loader2, 
  AlertCircle,
  FileText,
  Phone,
  MapPin,
  Check,
  ChevronRight,
  RefreshCw,
  Award
} from "lucide-react";
import { Patient } from "../types";
import { addPatient, isNationalIdRegistered } from "../services/db";

// Helper function to validate Taiwan National ID format
function validateTaiwanID(id: string): boolean {
  const cleanId = id.trim().toUpperCase();
  if (!/^[A-Z][12]\d{8}$/.test(cleanId)) return false;
  
  const alphabetMap: { [key: string]: number } = {
    A: 10, B: 11, C: 12, D: 13, E: 14, F: 15, G: 16, H: 17, I: 34,
    J: 18, K: 19, L: 20, M: 21, N: 22, O: 35, P: 23, Q: 24, R: 25,
    S: 26, T: 27, U: 28, V: 29, W: 32, X: 30, Y: 31, Z: 33
  };
  
  const n1 = alphabetMap[cleanId[0]];
  const d1 = Math.floor(n1 / 10);
  const d2 = n1 % 10;
  
  let sum = d1 + d2 * 9;
  for (let i = 1; i <= 8; i++) {
    sum += parseInt(cleanId[i]) * (9 - i);
  }
  sum += parseInt(cleanId[9]);
  
  return sum % 10 === 0;
}

export default function PatientPortal() {
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  
  // OCR Scan states
  const [scanImage, setScanImage] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [ocrLog, setOcrLog] = useState<string>("等待上傳健保卡...");

  // Patient Registration Details Model
  const [formData, setFormData] = useState({
    nationalId: "",
    name: "",
    birthDate: "",
    gender: "Male",
    phone: "",
    address: "",
    insuranceCardNumber: ""
  });

  // Consent & Signature Ref States
  const [hasSigned, setHasSigned] = useState<boolean>(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  
  // Camera streams
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // ---------------- STEP 1: CONTEXT INITIALIZATIONS (CANVAS DRAW) ----------------
  useEffect(() => {
    if (step === 1 && signatureCanvasRef.current) {
      const canvas = signatureCanvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.strokeStyle = "#2D3436";
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
      }
    }
  }, [step]);

  // Clean camera streams when component unmounts
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setErrorMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsCameraActive(true);
      }
    } catch (err) {
      console.error("Camera acquisition failed:", err);
      setErrorMsg("無法取得相機權限，請手動上傳健保卡照片");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, 640, 480);
        const dataUrl = canvas.toDataURL("image/jpeg");
        setScanImage(dataUrl);
        stopCamera();
      }
    }
  };

  // Drag and Drop files
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setScanImage(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Electronic agreement drawing handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    
    // Support mouse & touchscreen coords
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    
    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  };

  const drawSignature = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
    setHasSigned(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  // ---------------- PROCESS OCR VIA BACKEND GEMINI API ----------------
  const processOCR = async () => {
    if (!scanImage) return;
    
    setIsScanning(true);
    setErrorMsg("");
    setOcrLog("正在啟動 CareBridge 雲端 AI 醫療識別模組...");

    try {
      // Simulate stepping logs for clinician/patient visualization
      setTimeout(() => setOcrLog("正在提取台灣健保卡特徵點..."), 500);
      setTimeout(() => setOcrLog("正在利用 Gemini 辨識姓名與身分證字號..."), 1000);
      
      const response = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: scanImage })
      });

      const result = await response.json();

      if (response.ok && result?.success) {
        const ocrData = result.data;
        setFormData(prev => ({
          ...prev,
          name: ocrData.name || "",
          nationalId: ocrData.nationalId || "",
          birthDate: ocrData.birthDate || "",
          insuranceCardNumber: ocrData.insuranceCardNumber || ""
        }));
        
        setOcrLog("辨識完成！正在導入基本資料欄位...");
        setTimeout(() => {
          setIsScanning(false);
          setStep(3); // Advance to confirmed data form step
        }, 1200);
      } else {
        throw new Error(result?.error || "AI 辨識失敗");
      }
    } catch (err: any) {
      console.error("OCR API error:", err);
      setIsScanning(false);
      setErrorMsg(err.message || "伺服器辨識異常，請確認健保卡明亮度並重試，或手動填寫表格");
      // Fallback transition directly to step 3 allowing manual values insertion
      setTimeout(() => {
        setStep(3);
      }, 3000);
    }
  };

  // ---------------- SUBMIT REGISTRATION IN DATABASE ----------------
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    const cleanId = formData.nationalId.trim().toUpperCase();
    
    // 1. Check Taiwanese National ID Format validity
    if (!validateTaiwanID(cleanId)) {
      setErrorMsg("格式錯誤：身分證字號必須符合中華民國國民身分證格式 (1大寫英文字+9數字，且校驗合法)");
      setLoading(false);
      return;
    }

    // 2. Check 12-digit NHI card number
    if (!/^\d{12}$/.test(formData.insuranceCardNumber.trim())) {
      setErrorMsg("格式錯誤：台灣健保卡卡號必須為 12 碼純數字");
      setLoading(false);
      return;
    }

    // 3. Check Phone format
    if (!formData.phone.trim()) {
      setErrorMsg("請輸入病患聯絡電話");
      setLoading(false);
      return;
    }

    // 4. Capture Signature from canvas
    let signatureUrl = "";
    if (signatureCanvasRef.current && hasSigned) {
      signatureUrl = signatureCanvasRef.current.toDataURL("image/png");
    }

    try {
      // Check duplicated ID in DB to comply to: '身分證字號重複檢查 / 防止重複新增'
      const isRegistered = await isNationalIdRegistered(cleanId);
      if (isRegistered) {
        setErrorMsg(`病患重複：身分證字號 ${cleanId} 已經於此遠距資料庫完成註冊，無法重複登記。`);
        setLoading(false);
        return;
      }

      // Generate UUID
      const patientId = "pat_" + Math.random().toString(36).substring(2, 11);

      // Map to User Schema Requested:
      const newPatient: Patient = {
        id: patientId,
        nationalId: cleanId,
        name: formData.name.trim(),
        birthDate: formData.birthDate,
        gender: formData.gender,
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        insuranceCardNumber: formData.insuranceCardNumber.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        source: scanImage ? "ocr_scan" : "manual",
        status: "pending",
        digitalSignature: signatureUrl
      };

      // Write code database action
      await addPatient(newPatient);
      
      setSuccessMsg(`病患 ${newPatient.name} 遠距掛號與註冊成功！`);
      setStep(4); // Advance to completion screen
    } catch (err: any) {
      console.error("Register write error:", err);
      setErrorMsg(err.message || "資料庫寫入異常，請確認網路連線。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white rounded-[32px] border border-black/5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden" id="patient-wizard-card">
      
      {/* Dynamic Progress header */}
      <div className="bg-olive-500 px-6 py-6 text-white" id="progress-bar-container">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-white/10 rounded-xl">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold font-serif italic text-white tracking-tight">CareBridge 患者自主端</h2>
            <p className="text-xs text-olive-100 font-mono">遠距視訊診療掛號驗證 (臺灣 FHIR 標準連線)</p>
          </div>
        </div>
        
        {/* Visual Wizard Dots */}
        <div className="flex items-center justify-between mt-6 px-4">
          {[
            { label: "簽約同意", num: 1 },
            { label: "健保卡識別", num: 2 },
            { label: "核對資料", num: 3 },
            { label: "完成預約", num: 4 }
          ].map((item, idx) => (
            <div key={item.num} className="flex items-center flex-1 last:flex-initial">
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-300 ${
                  step === item.num 
                    ? "bg-white text-olive-500 scale-110 shadow-md transform" 
                    : step > item.num 
                      ? "bg-olive-200 text-olive-700" 
                      : "bg-olive-600/50 text-olive-200"
                }`}>
                  {step > item.num ? <Check className="w-4 h-4 text-olive-800" /> : item.num}
                </div>
                <span className="text-[10px] mt-1 text-olive-100 font-medium">{item.label}</span>
              </div>
              {idx < 3 && (
                <div className={`h-0.5 flex-1 mx-2 transition-colors duration-300 ${
                  step > item.num ? "bg-white" : "bg-olive-600/30"
                }`} />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-6 md:p-8" id="step-content-area">
        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="mb-6 p-4 bg-rose-50 border-l-4 border-rose-500 rounded-xl text-rose-800 text-sm flex items-start space-x-2"
          >
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-600" />
            <span className="leading-tight">{errorMsg}</span>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {/* STEP 1: CONSENT FORMS & DIGITAL SIGNATURE */}
          {step === 1 && (
            <motion.div
              key="consent-step"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-5"
            >
              <div className="border border-olive-200 bg-olive-50/40 p-4 rounded-2xl space-y-3">
                <h3 className="font-semibold text-slate-800 text-base flex items-center space-x-1 font-serif">
                  <FileText className="w-5 h-5 text-olive-500" />
                  <span>遠距醫療暨電子病歷隱私同意條款</span>
                </h3>
                <div className="text-xs text-slate-600 space-y-2 h-40 overflow-y-auto leading-relaxed pr-2 font-sans scrollbar-thin">
                  <p className="font-semibold text-slate-800">一、本系統提供之醫療服務說明</p>
                  <p>您即將透過本網站使用 CareBridge 遠距家庭科／視訊門診，符合衛生福利部「通訊診療辦法」之規範。本系統採用去中心化架構，您上傳之病歷、照片及處方將格式化為國際 FHIR 標準之 JSON 資料，並安全地傳輸、保存於加密資料庫中。</p>
                  
                  <p className="font-semibold text-slate-800">二、隱私安全與個人個資保障</p>
                  <p>為保障您的權益，系統將要求讀取相機，除協助您在註冊時掃描台灣健保卡正面特徵进行 OCR 身分驗證外，同時在醫生端門診通訊中提供雙向高清視訊連線。我們不留存多餘的影音敏感檔案，所有通訊加密實施。</p>
 
                  <p className="font-semibold text-slate-800">三、病人自主權與真實資料切結</p>
                  <p>本系統將透過身分證字號、健保卡編號防弊重複與偽造挂號，如有不實資訊、偽冒他人或冒用他人台灣健保卡之不當行為，行為人將負擔一切相關之中學民國刑民法法律責任。</p>
                </div>
              </div>
 
              {/* Digital Signature Pad */}
              <div className="space-y-2">
                <label className="block text-slate-700 text-xs font-semibold">
                  簽約確認（請於下方觸控板或鼠標親筆手寫電子簽章）
                </label>
                <div className="relative border-2 border-dashed border-olive-200 rounded-2xl overflow-hidden bg-slate-50">
                  <canvas
                    ref={signatureCanvasRef}
                    width={450}
                    height={150}
                    className="w-full h-[150px] cursor-crosshair touch-none dynamic-signature-canvas"
                    onMouseDown={startDrawing}
                    onMouseMove={drawSignature}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={drawSignature}
                    onTouchEnd={stopDrawing}
                  />
                  {!hasSigned && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-400 text-xs">
                      請在此處簽名 (Signature Required)
                    </div>
                  )}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center space-x-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>清除重簽</span>
                  </button>
                </div>
              </div>
 
              <button
                type="button"
                disabled={!hasSigned}
                onClick={() => setStep(2)}
                className={`w-full py-3.5 px-4 rounded-xl font-semibold flex items-center justify-center space-x-2 transition-all ${
                  hasSigned 
                    ? "bg-olive-500 hover:bg-olive-600 text-white shadow-md cursor-pointer hover:translate-y-[-1px]" 
                    : "bg-slate-200 text-slate-400 cursor-not-allowed"
                }`}
              >
                <span>同意並下一步：健保卡掃描</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </motion.div>
          )}

          {/* STEP 2: NHI HEALTH CARD OCR SCANNER & CAPTURE */}
          {step === 2 && (
            <motion.div
              key="scan-step"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="text-center space-y-1">
                <h4 className="font-semibold text-slate-800 text-lg">拍攝病患台灣健保卡正面</h4>
                <p className="text-xs text-slate-500">系統將運用 AI 模型自動解析身分字號、健保卡號與生日</p>
              </div>

              {/* Real camera video viewport */}
              {!scanImage ? (
                <div className="relative border border-slate-300 bg-slate-900 rounded-3xl h-64 overflow-hidden shadow-inner flex items-center justify-center">
                  {isCameraActive ? (
                    <>
                      <video 
                        ref={videoRef} 
                        className="w-full h-full object-cover transform scale-x-[-1]"
                        playsInline 
                        muted 
                      />
                      
                      {/* Taiwan NHI card alignment outline template overlays */}
                      <div className="absolute inset-0 border-[24px] border-slate-950/40 flex items-center justify-center pointer-events-none">
                        <div className="border-4 border-dashed border-sky-400 w-full max-w-[280px] h-[170px] rounded-xl flex items-center justify-center relative shadow-[0_0_15px_rgba(56,189,248,0.5)]">
                          <span className="text-[10px] bg-sky-500/80 text-white font-mono rounded px-2 absolute bottom-2 py-0.5">
                            請將健保卡置於框內
                          </span>
                        </div>
                      </div>

                      <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-3 px-4">
                        <button
                          type="button"
                          onClick={capturePhoto}
                          className="bg-olive-500 hover:bg-olive-600 text-white p-3 rounded-full shadow-lg flex items-center justify-center space-x-1"
                        >
                          <Camera className="w-6 h-6" />
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="bg-slate-700/85 hover:bg-slate-800/85 text-slate-100 p-3 rounded-full shadow text-xs font-semibold px-4"
                        >
                          取消
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center space-y-4 px-6 text-center">
                      <div className="p-4 bg-olive-50 rounded-full text-olive-500">
                        <CreditCard className="w-10 h-10 animate-pulse" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-slate-400">支援手機拍照直接擷取</p>
                      </div>
                      
                      <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3 w-full max-w-[320px]">
                        <button
                          type="button"
                          onClick={startCamera}
                          className="flex-1 py-2.5 px-4 bg-olive-500 hover:bg-olive-600 text-white rounded-xl text-xs font-semibold shadow hover:translate-y-[-1px] transition-all flex items-center justify-center space-x-1"
                        >
                          <Camera className="w-4 h-4" />
                          <span>打開相機拍照</span>
                        </button>
                        
                        <label className="flex-1 py-2.5 px-4 bg-slate-100 border border-slate-300 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold text-center cursor-pointer flex items-center justify-center space-x-1">
                          <Upload className="w-4 h-4" />
                          <span>上傳照片檔案</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleFileUpload} 
                            className="hidden" 
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative border border-slate-300 bg-slate-100 rounded-3xl h-64 overflow-hidden shadow flex items-center justify-center bg-cover bg-center" style={{ backgroundImage: `url(${scanImage})` }}>
                  {/* Visual Laser Scanning Animation Overlay strictly representing OCR processing */}
                  {isScanning && (
                    <div className="absolute inset-x-0 bg-gradient-to-b from-olive-400 to-olive-500/20 shadow-[0_0_10px_rgba(90,90,64,0.5)] h-1.5 animate-bounce z-10" />
                  )}

                  {isScanning && (
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                      <Loader2 className="w-10 h-10 animate-spin text-olive-400" />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold tracking-wide font-mono animate-pulse">{ocrLog}</p>
                        <p className="text-[10px] text-slate-400">正在透過伺服器 Gemini 健保局認證結構分析模組</p>
                      </div>
                    </div>
                  )}

                  {!isScanning && (
                    <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-3 px-4">
                      <button
                        type="button"
                        onClick={processOCR}
                        className="bg-olive-500 hover:bg-olive-600 text-white py-2.5 px-6 rounded-2xl shadow-lg font-semibold flex items-center space-x-2 text-sm hover:translate-y-[-1px] transition-transform"
                      >
                        <CheckCircle className="w-5 h-5" />
                        <span>確認無誤，傳送 AI 辨識</span>
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => {
                          setScanImage(null);
                          startCamera();
                        }}
                        className="bg-white hover:bg-slate-100 text-slate-800 py-2.5 px-4 border border-slate-300 rounded-2xl shadow text-xs font-semibold flex items-center space-x-1"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>重新拍攝</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Direct manual bypass */}
              <div className="flex justify-center border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="text-olive-600 hover:text-olive-800 font-semibold text-xs transition-colors flex items-center space-x-1"
                >
                  <span>跳過 AI OCR 掃描，直接手動填寫病患資料</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: DATA CONFIRMATION FORM */}
          {step === 3 && (
            <motion.div
              key="form-step"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="text-center space-y-1 mb-4">
                  <h4 className="font-semibold text-slate-800 text-lg">確認及補全掛號資料</h4>
                  <p className="text-xs text-slate-500">為完成通訊門診掛號，請確實核對以下台灣健保卡與個資欄位</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Name Input */}
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">病患姓名 (Name)</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        placeholder="請鍵入健保卡中文姓名"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white"
                      />
                    </div>
                  </div>

                  {/* National ID Input */}
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">身分證字號 (National ID)</label>
                    <div className="relative">
                      <CreditCard className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        maxLength={10}
                        placeholder="格式：A123456789"
                        value={formData.nationalId}
                        onChange={(e) => setFormData({ ...formData, nationalId: e.target.value.toUpperCase() })}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white placeholder:text-slate-300 font-mono"
                      />
                    </div>
                  </div>

                  {/* Birthdate Input */}
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">出生日期 (BirthDate)</label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="date"
                        required
                        value={formData.birthDate}
                        onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Insurance Card Number Input */}
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">健保卡卡號 (NHI Card Number)</label>
                    <div className="relative">
                      <CreditCard className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        maxLength={12}
                        placeholder="健保卡左下角 12 碼數字"
                        value={formData.insuranceCardNumber}
                        onChange={(e) => setFormData({ ...formData, insuranceCardNumber: e.target.value })}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Gender Select */}
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">生理性別 (Gender)</label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white"
                    >
                      <option value="Male">男性 (Male)</option>
                      <option value="Female">女性 (Female)</option>
                      <option value="Other">其他 (Other)</option>
                    </select>
                  </div>

                  {/* Phone Input */}
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">聯絡電話 (Phone)</label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        required
                        placeholder="格式：0912345678"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Address Input */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-600">現居地址 (Residential Address)</label>
                  <div className="relative">
                    <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="請輸入通訊聯繫地址"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:border-olive-500 focus:ring-1 focus:ring-olive-500 bg-white"
                    />
                  </div>
                </div>

                {/* Submitting Actions */}
                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="w-1/3 py-3 border border-slate-300 rounded-xl font-semibold text-slate-700 hover:bg-slate-50 transition-colors text-sm"
                  >
                    上一步
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-3 bg-olive-500 hover:bg-olive-600 text-white rounded-xl font-bold shadow-lg transition-transform hover:translate-y-[-1px] disabled:bg-slate-300 flex items-center justify-center space-x-2 text-sm"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>掛號資料加密儲存中...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-5 h-5" />
                        <span>確認資料，送出雲端掛號</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* STEP 4: SUCCESS REGISTRATION COMPLETIONS */}
          {step === 4 && (
            <motion.div
              key="success-step"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="text-center space-y-6 py-4"
            >
              <div className="inline-flex p-4 bg-emerald-100 rounded-full text-emerald-600 mb-2">
                <CheckCircle className="w-12 h-12" />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-slate-800">
                  {successMsg || "病患遠距掛號成功！"}
                </h3>
                <p className="text-xs text-slate-500 px-6 leading-relaxed">
                  系統已成功將您的資料封裝並寫入 CareBridge Clinical DB。本資料完全同步至診所醫護端後台，主治醫師與護理師將會接收到您的排隊掛號通知。
                </p>
              </div>

              {/* Patient App Ticket Summary Card */}
              <div className="border border-olive-200 bg-olive-50/40 p-5 rounded-2xl max-w-sm mx-auto text-left space-y-3 font-mono text-sm shadow-inner text-slate-700">
                <div className="text-center font-bold text-olive-700 text-base pb-2 border-b border-dashed border-olive-200">
                  CareBridge 視訊診療通行單
                </div>
                <div className="flex justify-between">
                  <span>病患姓名:</span>
                  <span className="font-semibold text-slate-900">{formData.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>身份證字號:</span>
                  <span className="font-semibold text-slate-900">{formData.nationalId}</span>
                </div>
                <div className="flex justify-between">
                  <span>出生年月日:</span>
                  <span className="font-semibold text-slate-900">{formData.birthDate}</span>
                </div>
                <div className="flex justify-between">
                  <span>健保卡編號:</span>
                  <span className="font-semibold text-slate-900">{formData.insuranceCardNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>就診狀態:</span>
                  <span className="bg-olive-500 text-white font-bold text-[10px] px-2.5 py-0.5 rounded-full uppercase animate-pulse">
                    排隊診察中
                  </span>
                </div>
                <div className="pt-2 text-[10px] text-slate-400 text-center leading-normal">
                  (已同步至醫生端雲端。門診通訊隨時開診。您可在此頁保留並靜待診所連絡)
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFormData({
                    nationalId: "",
                    name: "",
                    birthDate: "",
                    gender: "Male",
                    phone: "",
                    address: "",
                    insuranceCardNumber: ""
                  });
                  setScanImage(null);
                  clearSignature();
                  setStep(1);
                  setSuccessMsg("");
                }}
                className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-sm transition-colors"
                id="reset-form-btn"
              >
                註冊新病患
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  );
}
