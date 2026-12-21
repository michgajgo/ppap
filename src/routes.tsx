import type { RouteObject } from "react-router";
import App from "./App";
import Home from "./pages/Home";

export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { path: "*", element: <Home /> },
    ],
  },
];
