import { useEffect } from "react";
import "../css/style.css";
import "../css/components.css";
import { initQuizApp } from "../js/quiz.js";

/**
 * QuizMaster is written with plain HTML5 + CSS3 + vanilla JavaScript
 * (index.html, css/*, js/*). This component only boots the vanilla
 * application once the DOM is ready — no UI is rendered with React.
 */
export default function App() {
  useEffect(() => {
    initQuizApp();
  }, []);

  return null;
}
