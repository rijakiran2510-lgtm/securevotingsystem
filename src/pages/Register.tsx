import { useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Camera, Upload, CheckCircle, AlertCircle, ArrowLeft, ArrowRight, Loader2, Fingerprint, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const VALID_CNICS: Record<string, string> = {
  "35201-1234567-1": "Rija",
  "35201-2345678-2": "Mahnoor",
  "35201-3456789-3": "Rehan",
  "35201-4567890-4": "Saqib",
  "35201-5678901-5": "Eshal",
};

const Register = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<"success" | "failed" | null>(null);
  const [verificationReason, setVerificationReason] = useState("");

  // Form data
  const [name, setName] = useState("");
  const [cnic, setCnic] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Images
  const [idCardImage, setIdCardImage] = useState<string | null>(null);
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [selfieImage, setSelfieImage] = useState<string | null>(null);
  const [selfieBlob, setSelfieBlob] = useState<Blob | null>(null);

  // Camera
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  // Validation
  const nameValid = /^[A-Za-z\s]+$/.test(name) && name.trim().length > 0;
  const cnicValid = /^\d{5}-\d{7}-\d{1}$/.test(cnic);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const phoneValid = /^\d{11}$/.test(phone);
  const step1Valid = nameValid && cnicValid && emailValid && phoneValid;

  const formatCnic = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 13);
    if (digits.length <= 5) return digits;
    if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
  };

  const handleIdCardUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("File too large. Maximum size is 10MB.");
        return;
      }
      setIdCardFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setIdCardImage(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      toast.error("Camera access denied. Please allow camera permissions.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  }, []);

  const captureSelfie = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setSelfieImage(dataUrl);
    canvas.toBlob((blob) => {
      if (blob) setSelfieBlob(blob);
    }, "image/jpeg", 0.9);
    stopCamera();
  }, [stopCamera]);

  const verifyFace = async () => {
    if (!idCardImage || !selfieImage) {
      toast.error("Please provide both ID card and selfie images.");
      return;
    }

    // Validate CNIC against registered voters
    if (!VALID_CNICS[cnic]) {
      toast.error("CNIC not found in registered voters database.");
      setVerificationResult("failed");
      setVerificationReason("Your CNIC is not registered in the eligible voters database.");
      return;
    }

    if (VALID_CNICS[cnic].toLowerCase() !== name.trim().toLowerCase()) {
      toast.error("Name does not match the registered CNIC.");
      setVerificationResult("failed");
      setVerificationReason("The name you entered does not match the name registered with this CNIC.");
      return;
    }

    setLoading(true);
    setVerificationResult(null);
    setVerificationReason("");

    try {
      // Upload images to persistent storage
      const timestamp = Date.now();
      const sanitizedCnic = cnic.replace(/-/g, "");
      const idCardPath = `id-cards/${timestamp}-${sanitizedCnic}.jpg`;
      const selfiePath = `selfies/${timestamp}-${sanitizedCnic}.jpg`;

      if (idCardFile) {
        const { error: uploadErr } = await supabase.storage.from("voter-uploads").upload(idCardPath, idCardFile);
        if (uploadErr) console.error("ID card upload error:", uploadErr);
      }
      if (selfieBlob) {
        const { error: uploadErr } = await supabase.storage.from("voter-uploads").upload(selfiePath, selfieBlob);
        if (uploadErr) console.error("Selfie upload error:", uploadErr);
      }

      // Get public URLs for persistent storage
      const { data: idCardUrlData } = supabase.storage.from("voter-uploads").getPublicUrl(idCardPath);
      const { data: selfieUrlData } = supabase.storage.from("voter-uploads").getPublicUrl(selfiePath);

      // Call AI face matching with CNIC number for text verification
      const response = await supabase.functions.invoke("face-match", {
        body: {
          idCardImage: idCardImage,
          selfieImage: selfieImage,
          cnicNumber: cnic,
        },
      });

      if (response.error) {
        const errorMsg = response.error.message || "Verification service error";
        console.error("Face match invocation error:", errorMsg);
        throw new Error(errorMsg);
      }

      const result = response.data;

      if (result.error) {
        console.error("Face match service error:", result.error);
        setVerificationResult("failed");
        setVerificationReason(result.error);
        toast.error(result.error);
        return;
      }

      if (result.match && result.cnic_match !== false) {
        setVerificationResult("success");
        toast.success("Face and CNIC verification successful! Identity confirmed.");

        // Check if voter already exists
        const { data: existingVoter } = await supabase
          .from("voters")
          .select("id")
          .eq("cnic", cnic)
          .single();

        if (existingVoter) {
          // Update existing voter
          await supabase
            .from("voters")
            .update({
              verification_status: "verified",
              id_card_image_url: idCardUrlData?.publicUrl || null,
              selfie_url: selfieUrlData?.publicUrl || null,
            })
            .eq("cnic", cnic);
        } else {
          // Save voter data only after successful verification
          const { error: insertErr } = await supabase.from("voters").insert({
            name,
            cnic,
            email,
            phone,
            verification_status: "verified",
            id_card_image_url: idCardUrlData?.publicUrl || null,
            selfie_url: selfieUrlData?.publicUrl || null,
          });
          if (insertErr) {
            console.error("Voter insert error:", insertErr);
            if (insertErr.code === "23505") {
              toast.info("You are already registered. Proceeding to vote.");
            }
          }
        }
      } else {
        setVerificationResult("failed");
        const reasons: string[] = [];
        if (!result.match) reasons.push("Face does not match the ID card photo.");
        if (result.cnic_match === false) reasons.push(`CNIC number mismatch. Card shows: ${result.cnic_on_card || "unreadable"}`);
        const fullReason = reasons.join(" ") + (result.reason ? ` Details: ${result.reason}` : "");
        setVerificationReason(fullReason);
        toast.error("Verification failed. " + reasons[0]);
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setVerificationResult("failed");
      setVerificationReason(err.message || "Verification service error. Please retry.");
      toast.error("Verification service error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setVerificationResult(null);
    setVerificationReason("");
  };

  const proceedToVote = () => {
    navigate("/vote", { state: { voterCnic: cnic, voterName: name } });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="hero-gradient py-6">
        <div className="container mx-auto px-6 flex items-center justify-between">
          <button onClick={() => navigate("/")} className="flex items-center gap-2 text-primary-foreground/70 hover:text-primary-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm">Back to Home</span>
          </button>
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-secondary" />
            <span className="font-display font-bold text-primary-foreground">BlockVote</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-12 max-w-2xl">
        {/* Progress */}
        <div className="flex items-center justify-center mb-12">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-sm transition-all ${
                step >= s ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"
              }`}>
                {step > s ? <CheckCircle className="h-5 w-5" /> : s}
              </div>
              {s < 3 && <div className={`w-16 h-1 mx-2 rounded transition-all ${step > s ? "bg-secondary" : "bg-muted"}`} />}
            </div>
          ))}
        </div>

        {/* Step 1: Personal Info */}
        {step === 1 && (
          <div className="animate-fade-in">
            <h2 className="font-display text-3xl font-bold text-foreground mb-2">Personal Information</h2>
            <p className="text-muted-foreground mb-8">Enter your details exactly as they appear on your national ID card.</p>

            <div className="space-y-6">
              <div>
                <Label htmlFor="name">Full Name (alphabets only)</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value.replace(/[^A-Za-z\s]/g, ""))}
                  placeholder="Enter your full name"
                  className={!name ? "" : nameValid ? "border-success" : "border-destructive"}
                />
                {name && !nameValid && <p className="text-destructive text-xs mt-1">Only alphabets allowed</p>}
              </div>

              <div>
                <Label htmlFor="cnic">CNIC Number (XXXXX-XXXXXXX-X)</Label>
                <Input
                  id="cnic"
                  value={cnic}
                  onChange={(e) => setCnic(formatCnic(e.target.value))}
                  placeholder="35201-1234567-1"
                  maxLength={15}
                  className={!cnic ? "" : cnicValid ? "border-success" : "border-destructive"}
                />
                {cnic && !cnicValid && <p className="text-destructive text-xs mt-1">Format: XXXXX-XXXXXXX-X (15 characters including dashes)</p>}
              </div>

              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className={!email ? "" : emailValid ? "border-success" : "border-destructive"}
                />
                {email && !emailValid && <p className="text-destructive text-xs mt-1">Enter a valid email with @</p>}
              </div>

              <div>
                <Label htmlFor="phone">Phone Number (digits only, 11 digits)</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="03001234567"
                  className={!phone ? "" : phoneValid ? "border-success" : "border-destructive"}
                />
                {phone && !phoneValid && <p className="text-destructive text-xs mt-1">Enter exactly 11 digits</p>}
              </div>

              <Button
                onClick={() => setStep(2)}
                disabled={!step1Valid}
                className="w-full bg-primary text-primary-foreground py-6"
                size="lg"
              >
                Continue to ID Verification
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: ID Card + Selfie */}
        {step === 2 && (
          <div className="animate-fade-in">
            <h2 className="font-display text-3xl font-bold text-foreground mb-2">Identity Verification</h2>
            <p className="text-muted-foreground mb-8">Upload your CNIC card and take a live selfie for face matching. Both are mandatory.</p>

            <div className="space-y-8">
              {/* ID Card Upload */}
              <div>
                <Label className="text-base font-semibold mb-3 block">Step 1: Upload Your CNIC Card Image</Label>
                <p className="text-xs text-muted-foreground mb-3">Make sure the CNIC number is clearly visible on the card.</p>
                <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-secondary/50 transition-colors">
                  {idCardImage ? (
                    <div className="space-y-4">
                      <img src={idCardImage} alt="ID Card" className="max-h-48 mx-auto rounded-lg shadow-lg" />
                      <Button variant="outline" size="sm" onClick={() => { setIdCardImage(null); setIdCardFile(null); }}>
                        Change Image
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block">
                      <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                      <p className="text-muted-foreground mb-2">Click to upload or import from gallery</p>
                      <p className="text-xs text-muted-foreground">PNG, JPG up to 10MB</p>
                      <input type="file" accept="image/*" className="hidden" onChange={handleIdCardUpload} />
                    </label>
                  )}
                </div>
              </div>

              {/* Live Selfie */}
              <div>
                <Label className="text-base font-semibold mb-3 block">Step 2: Take a Live Selfie</Label>
                <p className="text-xs text-muted-foreground mb-3">Selfie must be taken live. Gallery uploads are not allowed for security.</p>
                <div className="border-2 border-dashed border-border rounded-xl p-6 text-center">
                  {selfieImage ? (
                    <div className="space-y-4">
                      <img src={selfieImage} alt="Selfie" className="max-h-48 mx-auto rounded-lg shadow-lg" />
                      <Button variant="outline" size="sm" onClick={() => { setSelfieImage(null); setSelfieBlob(null); }}>
                        Retake Selfie
                      </Button>
                    </div>
                  ) : cameraActive ? (
                    <div className="space-y-4">
                      <video ref={videoRef} autoPlay playsInline muted className="max-h-64 mx-auto rounded-lg shadow-lg transform -scale-x-100" />
                      <canvas ref={canvasRef} className="hidden" />
                      <div className="flex gap-3 justify-center">
                        <Button onClick={captureSelfie} className="bg-secondary text-secondary-foreground">
                          <Camera className="mr-2 h-4 w-4" />
                          Capture Selfie
                        </Button>
                        <Button variant="outline" onClick={stopCamera}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Camera className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                      <p className="text-muted-foreground mb-4">Take a live selfie for identity verification</p>
                      <Button onClick={startCamera} className="bg-primary text-primary-foreground">
                        <Camera className="mr-2 h-4 w-4" />
                        Open Camera
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-4">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1 py-6">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={() => setStep(3)}
                  disabled={!idCardImage || !selfieImage}
                  className="flex-1 bg-primary text-primary-foreground py-6"
                >
                  Verify Identity
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Verification */}
        {step === 3 && (
          <div className="animate-fade-in text-center">
            <h2 className="font-display text-3xl font-bold text-foreground mb-2">Face & CNIC Verification</h2>
            <p className="text-muted-foreground mb-8">Our AI will compare your selfie with your CNIC photo and verify the CNIC number.</p>

            <div className="grid grid-cols-2 gap-6 mb-8">
              <div className="card-gradient rounded-xl p-4 border border-border">
                <p className="text-xs text-muted-foreground mb-2 font-semibold">CNIC Card</p>
                {idCardImage && <img src={idCardImage} alt="ID Card" className="w-full h-40 object-cover rounded-lg" />}
              </div>
              <div className="card-gradient rounded-xl p-4 border border-border">
                <p className="text-xs text-muted-foreground mb-2 font-semibold">Live Selfie</p>
                {selfieImage && <img src={selfieImage} alt="Selfie" className="w-full h-40 object-cover rounded-lg" />}
              </div>
            </div>

            {verificationResult === null && !loading && (
              <Button onClick={verifyFace} size="lg" className="bg-secondary text-secondary-foreground px-12 py-6">
                <Fingerprint className="mr-2 h-5 w-5" />
                Start AI Verification
              </Button>
            )}

            {loading && (
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="h-12 w-12 text-secondary animate-spin" />
                <p className="text-muted-foreground">Analyzing facial features and CNIC number...</p>
                <p className="text-xs text-muted-foreground">This may take a few seconds</p>
              </div>
            )}

            {verificationResult === "success" && (
              <div className="space-y-6 animate-scale-in">
                <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto">
                  <CheckCircle className="h-10 w-10 text-success" />
                </div>
                <h3 className="font-display text-2xl font-bold text-success">Identity Verified!</h3>
                <p className="text-muted-foreground">Your face matches your CNIC and the CNIC number has been confirmed. You may now proceed to vote.</p>
                <Button onClick={proceedToVote} size="lg" className="bg-secondary text-secondary-foreground px-12 py-6">
                  Proceed to Vote
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </div>
            )}

            {verificationResult === "failed" && (
              <div className="space-y-6 animate-scale-in">
                <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
                  <AlertCircle className="h-10 w-10 text-destructive" />
                </div>
                <h3 className="font-display text-2xl font-bold text-destructive">Verification Failed</h3>
                <p className="text-muted-foreground max-w-md mx-auto">{verificationReason || "Face verification failed. Please ensure your selfie clearly shows your face and matches your ID card."}</p>
                <div className="flex gap-4 justify-center">
                  <Button onClick={handleRetry} className="bg-primary text-primary-foreground">
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Retry Verification
                  </Button>
                  <Button variant="outline" onClick={() => { setVerificationResult(null); setStep(2); }}>
                    Retake Photos
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Register;
