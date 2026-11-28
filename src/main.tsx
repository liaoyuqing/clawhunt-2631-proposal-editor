import { createRoot } from "react-dom/client";
import "tdesign-react/es/style/index.css";
import "./styles.css";
import App from "./App";

const container = document.getElementById("root");
if (!container) throw new Error("缺少挂载节点 #root");
createRoot(container).render(<App />);
