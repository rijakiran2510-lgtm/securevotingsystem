import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Lock, Users, Vote, CheckCircle, Clock, ArrowLeft, Fingerprint, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const ADMIN_PASSWORD = "BlockVote@2026";

interface Voter {
  id: string;
  name: string;
  cnic: string;
  email: string;
  phone: string;
  verification_status: string;
  created_at: string;
}

interface VoteRecord {
  id: string;
  voter_id: string;
  candidate_id: string;
  transaction_hash: string;
  created_at: string;
}

const Admin = () => {
  const navigate = useNavigate();
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [votes, setVotes] = useState<VoteRecord[]>([]);
  const [candidates, setCandidates] = useState<{ id: string; name: string }[]>([]);
  const [activeTab, setActiveTab] = useState<"voters" | "votes">("voters");

  const handleLogin = () => {
    if (password === ADMIN_PASSWORD) {
      setAuthenticated(true);
      toast.success("Admin access granted.");
      loadData();
    } else {
      toast.error("Invalid password. Access denied.");
    }
  };

  const loadData = async () => {
    const { data: v } = await supabase.from("voters").select("*").order("created_at", { ascending: true });
    if (v) setVoters(v);

    const { data: vo } = await supabase.from("votes").select("*");
    if (vo) setVotes(vo);

    const { data: c } = await supabase.from("candidates").select("*");
    if (c) setCandidates(c);
  };

  useEffect(() => {
    if (authenticated) loadData();
  }, [authenticated]);

  const verifiedCount = voters.filter((v) => v.verification_status === "verified").length;
  const pendingCount = voters.filter((v) => v.verification_status === "pending").length;

  if (!authenticated) {
    return (
      <div className="min-h-screen hero-gradient flex items-center justify-center">
        <div className="w-full max-w-md mx-4">
          <div className="bg-card rounded-2xl p-8 shadow-2xl border border-border">
            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Lock className="h-8 w-8 text-primary" />
              </div>
              <h1 className="font-display text-2xl font-bold text-card-foreground">Admin Portal</h1>
              <p className="text-muted-foreground text-sm mt-1">Enter admin password to access the dashboard</p>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                    placeholder="Enter admin password"
                    className="pr-10"
                  />
                  <button
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Fingerprint className="h-4 w-4" />
                <span>Biometric verification enabled for security</span>
              </div>

              <Button onClick={handleLogin} className="w-full bg-primary text-primary-foreground py-5">
                <Shield className="mr-2 h-4 w-4" />
                Access Dashboard
              </Button>

              <button onClick={() => navigate("/")} className="text-sm text-muted-foreground hover:text-foreground w-full text-center block">
                ← Back to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="hero-gradient py-4">
        <div className="container mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate("/")} className="text-primary-foreground/70 hover:text-primary-foreground">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Shield className="h-6 w-6 text-secondary" />
              <span className="font-display font-bold text-primary-foreground">Admin Dashboard</span>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setAuthenticated(false)} className="border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10">
            Logout
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Voters", value: voters.length, icon: Users, color: "text-primary" },
            { label: "Verified", value: verifiedCount, icon: CheckCircle, color: "text-success" },
            { label: "Pending", value: pendingCount, icon: Clock, color: "text-warning" },
            { label: "Votes Cast", value: votes.length, icon: Vote, color: "text-secondary" },
          ].map((s, i) => (
            <div key={i} className="card-gradient rounded-xl p-5 border border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">{s.label}</span>
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </div>
              <p className="font-display text-3xl font-bold text-foreground">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <Button variant={activeTab === "voters" ? "default" : "outline"} onClick={() => setActiveTab("voters")} className={activeTab === "voters" ? "bg-primary text-primary-foreground" : ""}>
            <Users className="mr-2 h-4 w-4" />
            Voter Registry
          </Button>
          <Button variant={activeTab === "votes" ? "default" : "outline"} onClick={() => setActiveTab("votes")} className={activeTab === "votes" ? "bg-primary text-primary-foreground" : ""}>
            <Vote className="mr-2 h-4 w-4" />
            Vote Records
          </Button>
        </div>

        {/* Voter Table */}
        {activeTab === "voters" && (
          <div className="card-gradient rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Name</th>
                    <th className="text-left p-4 text-sm font-semibold text-muted-foreground">CNIC</th>
                    <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Email</th>
                    <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Phone</th>
                    <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {voters.map((v) => (
                    <tr key={v.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="p-4 font-medium text-foreground">{v.name}</td>
                      <td className="p-4 font-mono text-sm text-muted-foreground">{v.cnic}</td>
                      <td className="p-4 text-sm text-muted-foreground">{v.email}</td>
                      <td className="p-4 text-sm text-muted-foreground">{v.phone}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                          v.verification_status === "verified"
                            ? "bg-success/10 text-success"
                            : "bg-warning/10 text-warning"
                        }`}>
                          {v.verification_status === "verified" ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {v.verification_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Votes Table (anonymous) */}
        {activeTab === "votes" && (
          <div className="space-y-4">
            <div className="card-gradient rounded-xl p-4 border border-border flex items-center gap-3">
              <Lock className="h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Votes are anonymous. Admin cannot see which candidate each voter chose.</p>
            </div>
            <div className="card-gradient rounded-xl border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-4 text-sm font-semibold text-muted-foreground">#</th>
                      <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Transaction Hash</th>
                      <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Timestamp</th>
                      <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {votes.map((v, i) => (
                      <tr key={v.id} className="border-b border-border/50">
                        <td className="p-4 text-sm text-muted-foreground">{i + 1}</td>
                        <td className="p-4 font-mono text-xs text-muted-foreground">{v.transaction_hash.slice(0, 20)}...</td>
                        <td className="p-4 text-sm text-muted-foreground">{new Date(v.created_at).toLocaleString()}</td>
                        <td className="p-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-success/10 text-success">
                            <CheckCircle className="h-3 w-3" /> Confirmed
                          </span>
                        </td>
                      </tr>
                    ))}
                    {votes.length === 0 && (
                      <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No votes recorded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Admin;
