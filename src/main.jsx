import React from "react";
import ReactDOM from "react-dom/client";
import QuizzesApp from "./quizzes/QuizzesApp.jsx";
import "react-quill/dist/quill.snow.css";   // WYSIWYG styles
import "./index.css";                       // optional

const API   = import.meta.env.VITE_API_BASE;
const COURSE= import.meta.env.VITE_COURSE || "CS3200-SP25";
const USER  = import.meta.env.VITE_USER_ID || "instructor1";
const ROLE  = import.meta.env.VITE_USER_ROLE || "instructor";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QuizzesApp
      baseUrl={API}
      courseId={COURSE}
      userId={USER}
      userRole={ROLE}
    />
  </React.StrictMode>
);
