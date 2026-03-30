import { createBrowserRouter, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import AuthGuard from "./components/AuthGuard";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import ConfirmEmailPage from "./pages/auth/ConfirmEmailPage";
import ChecksList from "./pages/ChecksList";
import CheckPage from "./pages/CheckPage";
import EventsList from "./pages/EventsList";
import EventDetail from "./pages/EventDetail";
import Playground from "./pages/Playground";
import Alerts from "./pages/Alerts";
import NewAlertChannel from "./pages/NewAlertChannel";
import EmailChannelSetup from "./pages/EmailChannelSetup";
import WebhookChannelSetup from "./pages/WebhookChannelSetup";
import EnvironmentVariables from "./pages/EnvironmentVariables";
import SettingsLayout from "./components/SettingsLayout";
import GeneralSettings from "./pages/settings/GeneralSettings";
import ApiKeysPage from "./pages/settings/ApiKeysPage";
import HeartbeatsList from "./pages/HeartbeatsList";
import HeartbeatForm from "./pages/HeartbeatForm";
import HeartbeatPage from "./pages/HeartbeatPage";
import HeartbeatEventDetail from "./pages/HeartbeatEventDetail";

export const router = createBrowserRouter([
  // Public routes
  { path: "/", element: <LandingPage /> },
  { path: "/auth/login", element: <LoginPage /> },
  { path: "/auth/signup", element: <SignupPage /> },
  { path: "/auth/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/auth/reset-password", element: <ResetPasswordPage /> },
  { path: "/auth/confirm-email", element: <ConfirmEmailPage /> },

  // Protected routes
  {
    path: "/app",
    element: <AuthGuard />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <ChecksList /> },
          { path: "playground", element: <Playground /> },
          { path: "checks/:hashId", element: <CheckPage /> },
          { path: "checks/:hashId/edit", element: <Playground /> },
          { path: "heartbeats", element: <HeartbeatsList /> },
          { path: "heartbeats/new", element: <HeartbeatForm /> },
          { path: "heartbeats/:hashId", element: <HeartbeatPage /> },
          { path: "heartbeats/:hashId/edit", element: <HeartbeatForm /> },
          { path: "heartbeats/:hashId/pings/:pingHashId", element: <HeartbeatEventDetail /> },
          { path: "events", element: <EventsList /> },
          { path: "events/:hashId", element: <EventDetail /> },
          { path: "alerts", element: <Alerts /> },
          { path: "alerts/channels/new", element: <NewAlertChannel /> },
          { path: "alerts/channels/new/email", element: <EmailChannelSetup /> },
          { path: "alerts/channels/new/webhook", element: <WebhookChannelSetup /> },
          { path: "alerts/channels/:hashId/edit/email", element: <EmailChannelSetup /> },
          { path: "alerts/channels/:hashId/edit/webhook", element: <WebhookChannelSetup /> },
          { path: "env-variables", element: <EnvironmentVariables /> },
          { path: "settings", element: <Navigate to="/app/settings/general" replace /> },
          {
            path: "settings",
            element: <SettingsLayout />,
            children: [
              { path: "general", element: <GeneralSettings /> },
              { path: "api-keys", element: <ApiKeysPage /> },
            ],
          },
        ],
      },
    ],
  },
]);
