// A module of its own, so the bundler splits every icon into one lazy chunk: a dynamic import of lucide-react itself, which the frontend also imports statically, merges them all into the entry bundle.
export { icons } from "lucide-react";
