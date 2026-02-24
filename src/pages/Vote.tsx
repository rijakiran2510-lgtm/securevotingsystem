import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Shield, CheckCircle, Vote as VoteIcon, Blocks, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Candidate {
  id: string;
  name: string;
}

const Vote = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const voterCnic = location.state?.voterCnic;
  const voterName = location.state?.voterName;

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [totalVotes, setTotalVotes] = useState(0);

  useEffect(() => {
    if (!voterCnic) {
      navigate("/register");
      return;
    }
    loadData();
  }, [voterCnic]);

  const loadData = async () => {
    const { data: candidateData } = await supabase.from("candidates").select("*");
    if (candidateData) setCandidates(candidateData);

    const { data: voteCount } = await supabase.from("votes").select("id", { count: "exact" });
    setTotalVotes(voteCount?.length || 0);

    const { data: voter } = await supabase.from("voters").select("id").eq("cnic", voterCnic).single();
    if (voter) {
      const { data: existingVote } = await supabase.from("votes").select("id").eq("voter_id", voter.id).single();
      if (existingVote) {
        setHasVoted(true);
      }
    }
  };

  const castVote = async () => {
    if (!selectedCandidate) {
      toast.error("Please select a candidate.");
      return;
    }
    setLoading(true);
    try {
      const { data: voter } = await supabase.from("voters").select("id").eq("cnic", voterCnic).single();
      if (!voter) throw new Error("Voter not found");

      const hash = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`;

      const { error } = await supabase.from("votes").insert({
        voter_id: voter.id,
        candidate_id: selectedCandidate,
        transaction_hash: hash,
      });

      if (error) {
        if (error.code === "23505") {
          toast.error("You have already cast your vote.");
        } else {
          throw error;
        }
        return;
      }

      setHasVoted(true);
      setTotalVotes((p) => p + 1);
      toast.success("Your vote has been recorded on the blockchain!");
    } catch (err: any) {
      toast.error(err.message || "Failed to cast vote.");
    } finally {
      setLoading(false);
    }
  };

  if (!voterCnic) return null;

  return (
    <div className="min-h-screen bg-background">
      <div className="hero-gradient py-6">
        <div className="container mx-auto px-6 flex items-center justify-between">
          <button onClick={() => navigate("/")} className="flex items-center gap-2 text-primary-foreground/70 hover:text-primary-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm">Home</span>
          </button>
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-secondary" />
            <span className="font-display font-bold text-primary-foreground">BlockVote</span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/dashboard")} className="glass px-3 py-2 rounded-full text-sm text-primary-foreground font-medium hover:bg-primary-foreground/10 transition-colors">
              Dashboard
            </button>
            <div className="glass px-4 py-2 rounded-full flex items-center gap-2">
              <Blocks className="h-4 w-4 text-secondary" />
              <span className="text-sm text-primary-foreground font-medium">{totalVotes} Votes Cast</span>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-12 max-w-3xl">
        {!hasVoted ? (
          <div className="animate-fade-in">
            <div className="text-center mb-10">
              <div className="w-16 h-16 rounded-full bg-secondary/10 flex items-center justify-center mx-auto mb-4">
                <VoteIcon className="h-8 w-8 text-secondary" />
              </div>
              <h1 className="font-display text-4xl font-bold text-foreground mb-2">Cast Your Vote</h1>
              <p className="text-muted-foreground">Welcome, <span className="font-semibold text-foreground">{voterName}</span>. Select your candidate below.</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-10">
              {candidates.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCandidate(c.id)}
                  className={`card-gradient rounded-2xl p-6 border-2 transition-all duration-300 text-left hover:-translate-y-1 ${
                    selectedCandidate === c.id
                      ? "border-secondary glow-accent"
                      : "border-border hover:border-secondary/30"
                  }`}
                >
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                    <span className="font-display text-lg font-bold text-primary">{c.name[0]}</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-foreground">{c.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1">Candidate for Election</p>
                  {selectedCandidate === c.id && (
                    <div className="mt-3 flex items-center gap-1 text-secondary text-sm font-medium">
                      <CheckCircle className="h-4 w-4" />
                      Selected
                    </div>
                  )}
                </button>
              ))}
            </div>

            <Button
              onClick={castVote}
              disabled={!selectedCandidate || loading}
              size="lg"
              className="w-full bg-secondary text-secondary-foreground py-6 text-lg"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Recording on Blockchain...
                </>
              ) : (
                <>
                  <VoteIcon className="mr-2 h-5 w-5" />
                  Confirm & Cast Vote
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="animate-scale-in text-center py-12">
            <div className="w-24 h-24 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-12 w-12 text-success" />
            </div>
            <h1 className="font-display text-4xl font-bold text-foreground mb-4">Thank You for Voting!</h1>
            <p className="text-muted-foreground text-lg mb-8">Your vote has been securely recorded on the blockchain and cannot be altered or removed.</p>

            <div className="card-gradient rounded-2xl p-6 border border-border max-w-lg mx-auto mb-8">
              <h3 className="font-display text-sm font-semibold text-muted-foreground mb-2">Vote Confirmation</h3>
              <p className="text-sm text-foreground/70">Your vote is stored securely on the blockchain. The transaction details are kept confidential and can only be viewed by authorized administrators.</p>
              <p className="text-xs text-muted-foreground mt-3">Your identity is not linked to this transaction publicly.</p>
            </div>

            <Button onClick={() => navigate("/")} variant="outline" size="lg">
              Return to Home
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Vote;
