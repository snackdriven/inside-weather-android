import {
  Dumbbell,
  BookOpen,
  Brain,
  ChefHat,
  Footprints,
  PenLine,
  Moon,
  Droplets,
  Heart,
  Music,
  Coffee,
  Bike,
  Camera,
  Gamepad2,
  Palette,
  ShoppingBag,
  Utensils,
  TreePine,
  Dog,
  Plane,
  type LucideProps,
} from "lucide-react";

const iconMap: Record<string, React.ComponentType<LucideProps>> = {
  dumbbell: Dumbbell,
  "book-open": BookOpen,
  brain: Brain,
  "chef-hat": ChefHat,
  footprints: Footprints,
  "pen-line": PenLine,
  moon: Moon,
  droplets: Droplets,
  heart: Heart,
  music: Music,
  coffee: Coffee,
  bike: Bike,
  camera: Camera,
  gamepad2: Gamepad2,
  palette: Palette,
  "shopping-bag": ShoppingBag,
  utensils: Utensils,
  "tree-pine": TreePine,
  dog: Dog,
  plane: Plane,
};

interface HabitIconProps extends LucideProps {
  name: string;
}

export default function HabitIcon({ name, ...props }: HabitIconProps) {
  const Icon = iconMap[name] || Heart;
  return <Icon {...props} />;
}
