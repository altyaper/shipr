import { useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Alert from "@mui/material/Alert";
import DeleteIcon from "@mui/icons-material/Delete";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import AddIcon from "@mui/icons-material/Add";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listApiKeys, createApiKey, deleteApiKey } from "../../services/api";

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const { data: keys = [], isLoading } = useQuery({
    queryKey: ["api-keys"],
    queryFn: listApiKeys,
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const [snippetCopied, setSnippetCopied] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{ hashId: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreate() {
    setError("");
    setCreating(true);
    try {
      const result = await createApiKey(keyName.trim());
      setCreatedKey(result.key);
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    } catch {
      setError("Failed to create API key");
    } finally {
      setCreating(false);
    }
  }

  function handleCloseCreate() {
    setCreateOpen(false);
    setKeyName("");
    setCreatedKey(null);
    setCopied(false);
    setError("");
  }

  async function handleCopy() {
    if (createdKey) {
      await navigator.clipboard.writeText(createdKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleCopySnippet() {
    const snippet = `curl -H "Authorization: Bearer my_token" http://localhost:3000/api/checks`;
    await navigator.clipboard.writeText(snippet);
    setSnippetCopied(true);
    setTimeout(() => setSnippetCopied(false), 2000);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteApiKey(deleteTarget.hashId);
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      setDeleteTarget(null);
    } catch {
      // silently fail
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          API Keys
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateOpen(true)}
        >
          Create API Key
        </Button>
      </Box>

      <Paper sx={{ bgcolor: "#0d1117" }}>
        {isLoading ? (
          <Box sx={{ p: 3, textAlign: "center" }}>
            <Typography color="text.secondary">Loading...</Typography>
          </Box>
        ) : keys.length === 0 ? (
          <Box sx={{ p: 3, textAlign: "center" }}>
            <Typography color="text.secondary">No API keys yet</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Key</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {keys.map((k) => (
                  <TableRow key={k.hashId}>
                    <TableCell>{k.name}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 13 }}>
                        {k.keyPrefix}...
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(k.createdAt).toLocaleDateString()}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          onClick={() => setDeleteTarget({ hashId: k.hashId, name: k.name })}
                          sx={{ color: "text.secondary", "&:hover": { color: "error.main" } }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Box sx={{ mt: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Use the API key as a Bearer token in the Authorization header when calling the Shipr API, e.g.:
        </Typography>
        <Box
          sx={{
            position: "relative",
            bgcolor: "#161b22",
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            p: 2,
            pr: 5,
            fontFamily: "monospace",
            fontSize: 12,
            color: "text.secondary",
            whiteSpace: "pre",
            overflowX: "auto",
          }}
        >
          <Tooltip title={snippetCopied ? "Copied!" : "Copy"}>
            <IconButton
              size="small"
              onClick={handleCopySnippet}
              sx={{ position: "absolute", top: 8, right: 8, color: "text.secondary" }}
            >
              <ContentCopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
{`curl -H "Authorization: Bearer my_token" http://localhost:3000/api/checks`}
        </Box>
      </Box>

      {/* Create dialog */}
      <Dialog
        open={createOpen}
        onClose={createdKey ? undefined : handleCloseCreate}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          {createdKey ? "API Key Created" : "Create API Key"}
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {createdKey ? (
            <>
              <Alert severity="warning" sx={{ mb: 2 }}>
                Make sure to copy it now. You won't be able to see it again.
              </Alert>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  bgcolor: "#161b22",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  p: 1.5,
                  fontFamily: "monospace",
                  fontSize: 13,
                  wordBreak: "break-all",
                }}
              >
                <Box sx={{ flex: 1 }}>{createdKey}</Box>
                <Tooltip title={copied ? "Copied!" : "Copy"}>
                  <IconButton size="small" onClick={handleCopy}>
                    <ContentCopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            </>
          ) : (
            <TextField
              label="Key name"
              fullWidth
              autoFocus
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g., CI pipeline"
              sx={{ mt: 1 }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {createdKey ? (
            <Button variant="contained" onClick={handleCloseCreate}>
              Done
            </Button>
          ) : (
            <>
              <Button onClick={handleCloseCreate}>Cancel</Button>
              <Button
                variant="contained"
                disabled={!keyName.trim() || creating}
                onClick={handleCreate}
              >
                {creating ? "Creating..." : "Create"}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Delete API Key</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? Any integrations using this key will stop working.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleting}
            onClick={handleDelete}
          >
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
