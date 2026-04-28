import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <p className="text-4xl font-bold text-muted-foreground mb-2">404</p>
      <p className="text-sm text-muted-foreground mb-6">Page not found</p>
      <Link href="/">
        <Button variant="outline" size="sm">
          <Home className="w-4 h-4 mr-2" />
          Back home
        </Button>
      </Link>
    </div>
  );
}
