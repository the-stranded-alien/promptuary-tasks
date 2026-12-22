"use client";
import dynamic from "next/dynamic";

// The app needs localStorage, so it renders only in the browser
const Loading = () => <main className="boot"><h1 className="sr-only">Tasks</h1></main>;
const TasksApp = dynamic(() => import("@/components/TasksApp"), { ssr: false, loading: Loading });

export default function Page() {
  return <TasksApp />;
}
