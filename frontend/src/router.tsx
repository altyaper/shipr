import { createBrowserRouter } from "react-router-dom";
import ChecksList from "./pages/ChecksList";
import CheckPage from "./pages/CheckPage";
import EventsList from "./pages/EventsList";
import EventDetail from "./pages/EventDetail";
import Playground from "./pages/Playground";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: ChecksList,
  },
  {
    path: "/playground",
    Component: Playground,
  },
  {
    path: "/checks/:hashId",
    Component: CheckPage,
  },
  {
    path: "/checks/:hashId/edit",
    Component: Playground,
  },
  {
    path: "/events",
    Component: EventsList,
  },
  {
    path: "/events/:hashId",
    Component: EventDetail,
  },
]);
