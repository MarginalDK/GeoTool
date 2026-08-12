import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, LogIn, Zap } from "lucide-react";

const CORAL = "#E8694A";

export default function TeamLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const login = trpc.team.login.useMutation({
    onSuccess: () => {
      // Use full page navigation so the new session cookie is sent with the next request
      window.location.href = "/team";
    },
    onError: (err) => {
      setError(err.message || "Forkert brugernavn eller adgangskode.");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    login.mutate({ username, password });
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: "#f5f4f0" }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: CORAL }}>
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-lg" style={{ fontFamily: "'Playfair Display', serif" }}>GEO Audit</span>
        </div>

        <Card className="border-0 shadow-lg" style={{ backgroundColor: "white" }}>
          <CardHeader className="pb-4">
            <CardTitle className="text-xl" style={{ fontFamily: "'Playfair Display', serif" }}>
              Team login
            </CardTitle>
            <CardDescription className="text-sm text-gray-500">
              Log ind for at tilgå scan-historik og admin-dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="username" className="text-sm font-medium">Brugernavn</Label>
                <Input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="din@email.dk"
                  required
                  className="h-10"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password" className="text-sm font-medium">Adgangskode</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="h-10"
                />
              </div>

              {error && (
                <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-md">{error}</p>
              )}

              <Button
                type="submit"
                disabled={login.isPending}
                className="w-full h-10 font-semibold text-white mt-1"
                style={{ backgroundColor: CORAL }}
              >
                {login.isPending
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Logger ind...</>
                  : <><LogIn className="w-4 h-4 mr-2" /> Log ind</>
                }
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-gray-400 mt-6">
          <a href="/" className="hover:underline">← Tilbage til forsiden</a>
        </p>
      </div>
    </div>
  );
}
