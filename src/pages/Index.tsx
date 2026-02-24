import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Shield, Lock, CheckCircle, Vote, Users, Eye, ChevronRight, Blocks, Fingerprint, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const benefits = [
  { icon: Lock, title: "Tamper-Proof Elections", desc: "Every vote is cryptographically sealed on the blockchain, making fraud impossible." },
  { icon: Eye, title: "Transparent Results", desc: "Real-time, publicly verifiable vote counts without compromising voter privacy." },
  { icon: Fingerprint, title: "Verified Voters Only", desc: "AI-powered face matching and CNIC verification ensure only eligible citizens vote." },
];

const securityFeatures = [
  { icon: Shield, title: "End-to-End Encryption", desc: "All data encrypted in transit and at rest using military-grade protocols." },
  { icon: Blocks, title: "Immutable Ledger", desc: "Blockchain ensures no vote can ever be altered, deleted, or duplicated." },
  { icon: Users, title: "One-Person-One-Vote", desc: "Biometric verification prevents any individual from voting twice." },
  { icon: CheckCircle, title: "Zero Manipulation", desc: "Decentralized validation eliminates single points of failure or control." },
];

interface CandidateVotes {
  name: string;
  votes: number;
}

const Index = () => {
  const [totalVotes, setTotalVotes] = useState(0);
  const [candidateVotes, setCandidateVotes] = useState<CandidateVotes[]>([]);
  const [totalVoters, setTotalVoters] = useState(0);

  const loadStats = async () => {
    const { data: candidates } = await supabase.from("candidates").select("*");
    const { data: votes } = await supabase.from("votes").select("candidate_id");
    const { count } = await supabase.from("voters").select("*", { count: "exact", head: true });

    setTotalVoters(count || 0);
    setTotalVotes(votes?.length || 0);

    if (candidates && votes) {
      const counts = candidates.map((c) => ({
        name: c.name,
        votes: votes.filter((v) => v.candidate_id === c.id).length,
      }));
      setCandidateVotes(counts);
    }
  };

  useEffect(() => {
    loadStats();

    const channel = supabase
      .channel("live-votes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "votes" }, () => {
        loadStats();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const maxVotes = Math.max(...candidateVotes.map((c) => c.votes), 1);

  return (
    <div className="min-h-screen">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-8 w-8 text-secondary" />
            <span className="font-display text-xl font-bold text-primary">BlockVote</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Features</a>
            <a href="#security" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Security</a>
            <a href="#live" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Live Results</a>
            <Link to="/dashboard">
              <Button variant="outline" size="sm">Dashboard</Button>
            </Link>
            <Link to="/register">
              <Button variant="outline" size="sm">Register</Button>
            </Link>
            <Link to="/admin">
              <Button size="sm" className="bg-primary text-primary-foreground">Admin</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero-gradient min-h-screen flex items-center relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-72 h-72 bg-secondary rounded-full blur-[120px]" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent rounded-full blur-[150px]" />
        </div>
        <div className="container mx-auto px-6 relative z-10 pt-20">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass mb-8 animate-fade-in">
              <Blocks className="h-4 w-4 text-secondary" />
              <span className="text-sm font-medium text-primary-foreground/80">Powered by Blockchain Technology</span>
            </div>
            <h1 className="font-display text-5xl md:text-7xl font-bold text-primary-foreground mb-6 animate-fade-in" style={{ animationDelay: "0.1s" }}>
              Secure Voting Powered by{" "}
              <span className="text-gradient">Blockchain</span>
            </h1>
            <p className="text-lg md:text-xl text-primary-foreground/70 mb-10 max-w-2xl mx-auto animate-fade-in" style={{ animationDelay: "0.2s" }}>
              A next-generation digital voting platform ensuring transparency, immutability, and complete voter privacy through cutting-edge blockchain technology.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in" style={{ animationDelay: "0.3s" }}>
              <Link to="/register">
                <Button size="lg" className="bg-secondary text-secondary-foreground hover:bg-secondary/90 text-base px-8 py-6 glow-accent">
                  <Vote className="mr-2 h-5 w-5" />
                  Register to Vote
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/admin">
                <Button size="lg" variant="outline" className="border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10 text-base px-8 py-6">
                  <Shield className="mr-2 h-5 w-5" />
                  Admin Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Blockchain Vote Counter */}
      <section id="live" className="py-24 bg-background">
        <div className="container mx-auto px-6">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-success/10 text-success text-sm font-medium mb-4">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              Live Updates
            </div>
            <h2 className="font-display text-4xl font-bold text-foreground mb-4">Real-Time Election Results</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">Watch votes being recorded on the blockchain in real-time. All counts are publicly verifiable.</p>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-4 mb-10 max-w-2xl mx-auto">
            {[
              { label: "Total Voters", value: totalVoters, icon: Users, color: "text-primary" },
              { label: "Votes Cast", value: totalVotes, icon: Vote, color: "text-secondary" },
              { label: "Pending", value: Math.max(totalVoters - totalVotes, 0), icon: Blocks, color: "text-warning" },
            ].map((s, i) => (
              <div key={i} className="card-gradient rounded-xl p-5 border border-border text-center">
                <s.icon className={`h-6 w-6 mx-auto mb-2 ${s.color}`} />
                <p className="font-display text-3xl font-bold text-foreground">{s.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Bar chart */}
          <div className="card-gradient rounded-2xl p-8 border border-border max-w-3xl mx-auto">
            <div className="flex items-center gap-2 mb-6">
              <BarChart3 className="h-5 w-5 text-secondary" />
              <h3 className="font-display text-lg font-semibold text-foreground">Candidate Results</h3>
            </div>
            <div className="space-y-4">
              {candidateVotes.map((c, i) => {
                const percentage = totalVotes > 0 ? Math.round((c.votes / totalVotes) * 100) : 0;
                const barColors = [
                  "bg-primary",
                  "bg-secondary",
                  "bg-accent",
                  "bg-success",
                ];
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-medium text-foreground">{c.name}</span>
                      <span className="text-sm text-muted-foreground">{c.votes} votes ({percentage}%)</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-8 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColors[i % barColors.length]} transition-all duration-700 ease-out flex items-center justify-end pr-3`}
                        style={{ width: `${maxVotes > 0 ? (c.votes / maxVotes) * 100 : 0}%`, minWidth: c.votes > 0 ? "2rem" : "0" }}
                      >
                        {c.votes > 0 && <span className="text-xs font-bold text-primary-foreground">{c.votes}</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
              {candidateVotes.length === 0 && (
                <p className="text-center text-muted-foreground py-8">Loading candidates...</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="features" className="py-24 bg-background">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl font-bold text-foreground mb-4">Why Choose BlockVote?</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">Our platform combines the power of blockchain with advanced AI verification to deliver the most secure voting experience.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {benefits.map((b, i) => (
              <div key={i} className="group card-gradient rounded-2xl p-8 border border-border hover:border-secondary/40 transition-all duration-300 hover:-translate-y-1 glow-primary animate-fade-in" style={{ animationDelay: `${i * 0.15}s` }}>
                <div className="w-14 h-14 rounded-xl bg-secondary/10 flex items-center justify-center mb-6 group-hover:bg-secondary/20 transition-colors">
                  <b.icon className="h-7 w-7 text-secondary" />
                </div>
                <h3 className="font-display text-xl font-semibold text-foreground mb-3">{b.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="py-24 hero-gradient">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl font-bold text-primary-foreground mb-4">Military-Grade Security</h2>
            <p className="text-primary-foreground/60 text-lg max-w-2xl mx-auto">Every layer of our platform is designed with security as the top priority.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {securityFeatures.map((f, i) => (
              <div key={i} className="glass rounded-2xl p-6 hover:bg-primary-foreground/5 transition-all duration-300 animate-fade-in" style={{ animationDelay: `${i * 0.1}s` }}>
                <f.icon className="h-10 w-10 text-secondary mb-4" />
                <h3 className="font-display text-lg font-semibold text-primary-foreground mb-2">{f.title}</h3>
                <p className="text-sm text-primary-foreground/60">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-6 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground mb-4">Ready to Cast Your Vote?</h2>
          <p className="text-muted-foreground mb-8 max-w-lg mx-auto">Join millions of citizens in the most secure digital voting experience ever created.</p>
          <Link to="/register">
            <Button size="lg" className="bg-primary text-primary-foreground px-10 py-6 text-base">
              Get Started Now
              <ChevronRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="hero-gradient py-8">
        <div className="container mx-auto px-6 text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Shield className="h-5 w-5 text-secondary" />
            <span className="font-display font-bold text-primary-foreground">BlockVote</span>
          </div>
          <p className="text-sm text-primary-foreground/40">© 2026 BlockVote. Secure Blockchain Voting Platform. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
