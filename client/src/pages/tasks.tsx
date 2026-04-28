import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Check } from "lucide-react";
import type { Task } from "@shared/schema";

export default function TasksPage() {
  const [newTask, setNewTask] = useState("");
  const { toast } = useToast();

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const addMutation = useMutation({
    mutationFn: async (title: string) => {
      return apiRequest("POST", "/api/tasks", {
        title,
        createdAt: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setNewTask("");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: number; completed: boolean }) => {
      return apiRequest("PATCH", `/api/tasks/${id}`, {
        completed: completed ? 1 : 0,
        completedAt: completed ? new Date().toISOString() : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/tasks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Gone", description: "Vanished into the void where socks live." });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTask.trim();
    if (!trimmed) return;
    addMutation.mutate(trimmed);
  };

  const activeTasks = tasks.filter((t) => !t.completed);
  const completedTasks = tasks.filter((t) => t.completed);
  const allDone = tasks.length > 0 && activeTasks.length === 0;

  if (isLoading) {
    return (
      <div className="space-y-5 pt-2">
        <div className="space-y-2">
          <div className="h-3 w-20 bg-muted rounded animate-pulse" />
          <div className="h-7 w-48 bg-muted rounded animate-pulse" />
        </div>
        <div className="h-12 bg-muted rounded-2xl animate-pulse" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 bg-muted rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-7 pt-2 pb-4">
      {/* Header */}
      <div className="hero-rail py-1 space-y-1.5">
        <p className="mono-label text-[10px] text-brand-magenta">
          // Things, in a list
        </p>
        <h2 data-testid="text-tasks-title" className="display-heading text-[26px] leading-[1.1]">
          {allDone ? (
            <>Empty inbox.<br /><span className="text-muted-foreground font-semibold normal-case tracking-tight" style={{fontFamily: 'var(--font-sans)'}}>Cinematic. Possibly fictional.</span></>
          ) : activeTasks.length > 0 ? (
            <>{activeTasks.length} small mission{activeTasks.length === 1 ? "" : "s"}<br /><span className="text-muted-foreground font-semibold normal-case tracking-tight" style={{fontFamily: 'var(--font-sans)'}}>{activeTasks.length === 1 ? "awaiting briefing." : "awaiting your attention."}</span></>
          ) : (
            <>A clean slate.<br /><span className="text-muted-foreground font-semibold normal-case tracking-tight" style={{fontFamily: 'var(--font-sans)'}}>Almost suspicious.</span></>
          )}
        </h2>
      </div>

      {/* Add task form */}
      <form onSubmit={handleSubmit} className="flex gap-2" data-testid="form-add-task">
        <Input
          data-testid="input-new-task"
          placeholder="A tiny errand for future you..."
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          className="bg-card border-border h-12 rounded-2xl px-4 text-sm placeholder:text-muted-foreground/60"
        />
        <Button
          type="submit"
          disabled={addMutation.isPending || !newTask.trim()}
          data-testid="button-add-task"
          className="h-12 w-12 shrink-0 rounded-2xl shadow-lg shadow-primary/20"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
        </Button>
      </form>

      {/* Empty state */}
      {tasks.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <p className="font-display text-[13px] font-bold uppercase tracking-[0.1em] mb-2">No assignments.</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The list is empty. The list is patient.<br />
            <span className="text-muted-foreground/70">Add a thing whenever a thing arrives.</span>
          </p>
        </div>
      ) : (
        <>
          {activeTasks.length > 0 && (
            <div className="space-y-2">
              {activeTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={(completed) =>
                    toggleMutation.mutate({ id: task.id, completed })
                  }
                  onDelete={() => deleteMutation.mutate(task.id)}
                />
              ))}
            </div>
          )}

          {completedTasks.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-baseline gap-2 accent-underline pb-1.5">
                <h3 className="mono-label text-[11px] text-brand-magenta">// Vanquished</h3>
                <span className="font-mono text-[10px] text-muted-foreground tabular">
                  [{completedTasks.length}]
                </span>
              </div>
              <div className="space-y-2">
                {completedTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={(completed) =>
                      toggleMutation.mutate({ id: task.id, completed })
                    }
                    onDelete={() => deleteMutation.mutate(task.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function TaskRow({
  task,
  onToggle,
  onDelete,
}: {
  task: Task;
  onToggle: (completed: boolean) => void;
  onDelete: () => void;
}) {
  const isComplete = !!task.completed;

  return (
    <div
      data-testid={`task-${task.id}`}
      className={`group flex items-center gap-3 p-3.5 rounded-2xl border transition-colors ${
        isComplete
          ? "bg-muted/40 border-transparent"
          : "bg-card border-border hover:border-foreground/20"
      }`}
    >
      <button
        data-testid={`checkbox-task-${task.id}`}
        onClick={() => onToggle(!isComplete)}
        className={`w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all ${
          isComplete
            ? "bg-primary border-primary"
            : "border-muted-foreground/40 hover:border-primary"
        }`}
        aria-label={isComplete ? "Mark incomplete" : "Mark complete"}
      >
        {isComplete && (
          <Check className="w-3.5 h-3.5 text-primary-foreground" strokeWidth={3.5} />
        )}
      </button>
      <span
        className={`flex-1 text-sm leading-snug ${
          isComplete
            ? "line-through text-muted-foreground"
            : "text-foreground font-medium"
        }`}
      >
        {task.title}
      </span>
      <button
        data-testid={`button-delete-task-${task.id}`}
        onClick={onDelete}
        className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
        aria-label="Delete task"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
