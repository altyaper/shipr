import { createBrowserRouter } from "react-router-dom";
import Layout from "./components/Layout";
import ChecksList from "./pages/ChecksList";
import CheckPage from "./pages/CheckPage";
import EventsList from "./pages/EventsList";
import EventDetail from "./pages/EventDetail";
import Playground from "./pages/Playground";
import Alerts from "./pages/Alerts";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <ChecksList /> },
      { path: "playground", element: <Playground /> },
      { path: "checks/:hashId", element: <CheckPage /> },
      { path: "checks/:hashId/edit", element: <Playground /> },
      { path: "events", element: <EventsList /> },
      { path: "events/:hashId", element: <EventDetail /> },
      { path: "alerts", element: <Alerts /> },
    ],
  },
]);
