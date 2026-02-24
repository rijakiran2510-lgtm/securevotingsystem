import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Shield, Users, Vote, BarChart3, Calendar, Trophy, TrendingUp, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const CANDIDATE_NAMES = ["Attiya", "Ishrat", "Saba", "Mehwish"];
const BAR_COLORS = ["bg-primary", "bg-secondary", "bg-accent", "bg-success"];

// Generate stable random votes between 10-15 that only increase
const generateInitialVotes = () => CANDIDATE_NAMES.map(() => Math.floor(Math.random() * 6) + 10);

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState<"candidates" | "elections" | "results">("candidates");
  const [voteCounts, setVoteCounts] = useState<number[]>(() => generateInitialVotes());
  const prevVoteCounts = useRef<number[]>([...voteCounts]);

  // Simulate vote increases (monotonic - never decrease)
  useEffect(() => {
    const interval = setInterval(() => {
      setVoteCounts(prev => {
        const newCounts = prev.map(count => {
          // 30% chance to increase by 1
          if (Math.random() < 0.3) return count + 1;
          return count;
        });
        prevVoteCounts.current = prev;
        return newCounts;
      });
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  const totalVotes = voteCounts.reduce((a, b) => a + b, 0);
  const maxVotes = Math.max(...voteCounts, 1);

  const sidebarTabs = [
    { key: "candidates" as const, label: "Candidates", icon: Users },
    { key: "elections" as const, label: "Elections", icon: Calendar },
    { key: "results" as const, label: "Results", icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="hero-gradient py-4">
        <div className="container mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-secondary" />
            <span className="font-display font-bold text-primary-foreground">BlockVote Dashboard</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="outline" size="sm" className="border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10">
                Home
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm" className="bg-secondary text-secondary-foreground">
                <Vote className="mr-2 h-4 w-4" />
                Register to Vote
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="flex min-h-[calc(100vh-64px)]">
        {/* Sidebar */}
        <aside className="w-64 border-r border-border bg-card p-4 hidden md:block">
          <h3 className="font-display font-semibold text-foreground mb-4 px-3">Navigation</h3>
          <nav className="space-y-1">
            {sidebarTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="mt-8 px-3">
            <div className="card-gradient rounded-xl p-4 border border-border">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-4 w-4 text-secondary" />
                <span className="text-xs font-semibold text-foreground">Live Stats</span>
              </div>
              <p className="text-2xl font-display font-bold text-foreground">{totalVotes}</p>
              <p className="text-xs text-muted-foreground">Total Votes Cast</p>
            </div>
          </div>
        </aside>

        {/* Mobile tabs */}
        <div className="md:hidden flex gap-1 p-2 border-b border-border w-full bg-card">
          {sidebarTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeTab === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <tab.icon className="h-3 w-3" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main content */}
        <main className="flex-1 p-6 md:p-8">
          {/* Candidates Tab */}
          {activeTab === "candidates" && (
            <div className="animate-fade-in">
              <h2 className="font-display text-3xl font-bold text-foreground mb-2">Candidates</h2>
              <p className="text-muted-foreground mb-8">Meet the candidates for the current election.</p>

              <div className="grid sm:grid-cols-2 gap-6">
                {CANDIDATE_NAMES.map((name, i) => (
                  <div key={name} className="card-gradient rounded-2xl p-6 border border-border hover:border-secondary/40 transition-all hover:-translate-y-1">
                    <div className="flex items-start gap-4">
                      <div className={`w-14 h-14 rounded-full flex items-center justify-center text-primary-foreground font-display font-bold text-xl ${BAR_COLORS[i]}`}>
                        {name[0]}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-display text-xl font-semibold text-foreground">{name}</h3>
                        <p className="text-sm text-muted-foreground mt-1">Candidate for Election 2026</p>
                        <div className="flex items-center gap-2 mt-3">
                          <Vote className="h-4 w-4 text-secondary" />
                          <span className="text-sm font-medium text-foreground">{voteCounts[i]} votes</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Elections Tab */}
          {activeTab === "elections" && (
            <div className="animate-fade-in">
              <h2 className="font-display text-3xl font-bold text-foreground mb-2">Elections</h2>
              <p className="text-muted-foreground mb-8">Active and upcoming elections.</p>

              <div className="card-gradient rounded-2xl p-6 border border-border mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-success animate-pulse" />
                    <h3 className="font-display text-lg font-semibold text-foreground">General Election 2026</h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-success/10 text-success text-xs font-medium">Active</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-muted/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-display font-bold text-foreground">{CANDIDATE_NAMES.length}</p>
                    <p className="text-xs text-muted-foreground">Candidates</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-display font-bold text-foreground">{totalVotes}</p>
                    <p className="text-xs text-muted-foreground">Votes Cast</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-display font-bold text-foreground">5</p>
                    <p className="text-xs text-muted-foreground">Registered Voters</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3 text-center">
                    <p className="text-2xl font-display font-bold text-foreground">Ongoing</p>
                    <p className="text-xs text-muted-foreground">Status</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  This election uses blockchain-backed voting with AI-powered identity verification to ensure security and transparency.
                </p>
              </div>

              <div className="card-gradient rounded-2xl p-6 border border-border opacity-60">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-muted-foreground" />
                    <h3 className="font-display text-lg font-semibold text-foreground">Local Council Election</h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground text-xs font-medium">Upcoming</span>
                </div>
                <p className="text-sm text-muted-foreground">Scheduled for Q3 2026. Registration will open soon.</p>
              </div>
            </div>
          )}

          {/* Results Tab */}
          {activeTab === "results" && (
            <div className="animate-fade-in">
              <h2 className="font-display text-3xl font-bold text-foreground mb-2">Election Results</h2>
              <p className="text-muted-foreground mb-8">Real-time vote distribution across candidates.</p>

              {/* Bar Chart */}
              <div className="card-gradient rounded-2xl p-8 border border-border mb-8">
                <div className="flex items-center gap-2 mb-6">
                  <BarChart3 className="h-5 w-5 text-secondary" />
                  <h3 className="font-display text-lg font-semibold text-foreground">Vote Distribution</h3>
                  <span className="ml-auto text-xs text-muted-foreground flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                    Live
                  </span>
                </div>

                {/* Vertical bar chart */}
                <div className="flex items-end justify-around gap-4 h-64 mb-4 px-4">
                  {CANDIDATE_NAMES.map((name, i) => {
                    const heightPct = maxVotes > 0 ? (voteCounts[i] / maxVotes) * 100 : 0;
                    return (
                      <div key={name} className="flex flex-col items-center flex-1 h-full justify-end">
                        <span className="text-sm font-bold text-foreground mb-2">{voteCounts[i]}</span>
                        <div
                          className={`w-full max-w-[60px] ${BAR_COLORS[i]} rounded-t-lg transition-all duration-1000 ease-out`}
                          style={{ height: `${Math.max(heightPct, 5)}%` }}
                        />
                        <span className="text-xs text-muted-foreground mt-2 font-medium">{name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Leader board */}
              <div className="card-gradient rounded-2xl p-6 border border-border">
                <div className="flex items-center gap-2 mb-4">
                  <Trophy className="h-5 w-5 text-warning" />
                  <h3 className="font-display text-lg font-semibold text-foreground">Leaderboard</h3>
                </div>
                <div className="space-y-3">
                  {CANDIDATE_NAMES
                    .map((name, i) => ({ name, votes: voteCounts[i], color: BAR_COLORS[i] }))
                    .sort((a, b) => b.votes - a.votes)
                    .map((c, rank) => {
                      const pct = totalVotes > 0 ? Math.round((c.votes / totalVotes) * 100) : 0;
                      return (
                        <div key={c.name} className="flex items-center gap-4">
                          <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                            rank === 0 ? "bg-warning/20 text-warning" : "bg-muted text-muted-foreground"
                          }`}>
                            {rank + 1}
                          </span>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium text-foreground">{c.name}</span>
                              <span className="text-sm text-muted-foreground">{c.votes} votes ({pct}%)</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${c.color} transition-all duration-700`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
