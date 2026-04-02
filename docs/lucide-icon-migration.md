# Lucide Icon Migration Guide

## Overview

This document outlines the migration from Material UI icons to Lucide React icons across the Shipr frontend application.

## Why Lucide?

- **Modern Design**: Cleaner, more consistent icon set aligned with current design trends
- **Better Tree-Shaking**: Smaller bundle size due to better tree-shaking support
- **Simpler API**: More intuitive API with `size` prop instead of complex `sx` styling
- **Active Maintenance**: Regular updates and new icons added frequently

## Migration Status

**Date Started**: 2026-04-02
**Date Completed**: 2026-04-02
**Files Migrated**: 31/31
**Status**: ✅ COMPLETE

### Phase 1: Critical Components ✅
- [x] Layout.tsx (10 icons) ✅
- [x] ChecksList.tsx (21 icons) ✅
- [x] EventsList.tsx (7 icons) ✅

### Phase 2: High-Impact Pages ✅
- [x] EventDetail.tsx (13 icons) ✅
- [x] CheckPage.tsx (10 icons) ✅
- [x] LandingPage.tsx (11 icons) ✅
- [x] HeartbeatPage.tsx (6 icons) ✅
- [x] HeartbeatsList.tsx (7 icons) ✅

### Phase 3: Remaining Pages ✅
- [x] Playground.tsx ✅
- [x] Alerts.tsx ✅
- [x] EnvironmentVariables.tsx ✅
- [x] HeartbeatEventDetail.tsx ✅
- [x] NewAlertChannel.tsx ✅
- [x] WebhookChannelSetup.tsx ✅
- [x] HeartbeatForm.tsx ✅
- [x] ApiKeysPage.tsx ✅
- [x] LoginPage.tsx ✅
- [x] SignupPage.tsx ✅
- [x] ForgotPasswordPage.tsx ✅

### Phase 4: Remaining Components ✅
- [x] TestReport.tsx ✅
- [x] SettingsLayout.tsx ✅
- [x] SaveButton.tsx ✅
- [x] RunButton.tsx ✅
- [x] NotificationEventsSection.tsx ✅
- [x] LogsPanel.tsx ✅
- [x] CheckRunsChart.tsx ✅
- [x] ChannelSubscriptions.tsx ✅
- [x] ErrorGroupsSection.tsx ✅
- [x] ErrorCountsChart.tsx ✅
- [x] CheckDurationChart.tsx ✅
- [x] LoadingMetricsChart.tsx ✅

## Icon API Comparison

### Material UI Icons
```tsx
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';

<CheckCircleIcon sx={{ fontSize: 18, color: 'success.main' }} />
<CancelIcon fontSize="small" />
```

### Lucide React
```tsx
import { CheckCircle, XCircle } from 'lucide-react';

<CheckCircle size={18} style={{ color: 'var(--success-main)' }} />
<XCircle size={16} />
```

## Key Differences

1. **Import Style**: Named imports vs default imports
2. **Sizing**: `size` prop vs `fontSize` or `sx={{ fontSize }}`
3. **Naming**: No `Icon` suffix in Lucide
4. **Stroke Width**: `strokeWidth` prop for line thickness

## Complete Icon Mapping

| MUI Icon | Lucide Icon | Notes |
|----------|-------------|-------|
| AddIcon | Plus | |
| DeleteIcon | Trash2 | Use Trash2 for modern look |
| EditIcon | Pencil | |
| CheckCircleIcon | CheckCircle | |
| CancelIcon | XCircle | |
| WarningAmberIcon | AlertTriangle | |
| ErrorOutlineIcon | AlertCircle | |
| CheckCircleOutlineIcon | CircleCheck | |
| ContentCopyIcon | Copy | |
| InfoOutlinedIcon | Info | |
| ArrowBackIcon | ArrowLeft | |
| ChevronRightIcon | ChevronRight | |
| ChevronLeftIcon | ChevronLeft | |
| ExpandMoreIcon | ChevronDown | |
| ExpandLessIcon | ChevronUp | |
| SearchIcon | Search | |
| EmailIcon | Mail | |
| HttpIcon | Globe | |
| SendIcon | Send | |
| MoreVertIcon | MoreVertical | |
| FiberManualRecordIcon | Circle | Filled by default |
| FavoriteBorderIcon | Heart | |
| FormatListBulletedIcon | List | |
| SaveIcon | Save | |
| CheckIcon | Check | |
| CloseIcon | X | |
| SettingsIcon | Settings | |
| KeyIcon | Key | |
| PlayArrowIcon | Play | |
| PlaylistAddCheckIcon | ListPlus | |
| FolderIcon | Folder | |
| FolderOpenIcon | FolderOpen | |
| DriveFileMoveIcon | FolderInput | |
| RemoveCircleOutlineIcon | CircleMinus | |
| CreateNewFolderIcon | FolderPlus | |
| LanguageIcon | Globe | |
| CloudUploadOutlinedIcon | CloudUpload | |
| PauseCircleOutlineIcon | PauseCircle | |
| PlayCircleOutlineIcon | PlayCircle | |
| AssessmentIcon | BarChart3 | |
| StopIcon | Square | |
| MonitorHeartIcon | HeartPulse | |
| FactCheckIcon | ClipboardCheck | |
| ListAltIcon | ListChecks | |
| NotificationsIcon | Bell | |
| LogoutIcon | LogOut | |
| BoltIcon | Zap | |
| CodeIcon | Code | |
| PublicIcon | Globe | |
| NotificationsActiveIcon | BellRing | |
| FavoriteIcon | Heart | Filled variant |
| TerminalIcon | Terminal | |
| VisibilityIcon | Eye | |
| SpeedIcon | Gauge | |
| ShieldIcon | Shield | |
| WebhookIcon | Webhook | |
| EventNoteIcon | CalendarDays | |
| MailOutlineIcon | Mail | |
| ArchiveOutlinedIcon | Archive | |
| DeleteOutlineIcon | Trash2 | |
| HourglassEmptyIcon | Hourglass | |
| ScienceIcon | FlaskConical | |
| KeyboardArrowDownIcon | ChevronDown | |
| KeyboardArrowUpIcon | ChevronUp | |
| ArrowUpwardIcon | ArrowUp | |
| ArrowDownwardIcon | ArrowDown | |
| PhotoIcon | Image | |
| SkipNextIcon | SkipForward | |
| TimerOffIcon | TimerOff | |
| CalendarTodayIcon | Calendar | |

## Migration Checklist Per File

When migrating a file:

- [ ] Replace all MUI icon imports with Lucide named imports
- [ ] Update icon component names (remove `Icon` suffix)
- [ ] Replace `sx={{ fontSize: X }}` with `size={X}`
- [ ] Replace `fontSize="small"` with `size={16}` or `size={18}`
- [ ] Replace `fontSize="large"` with `size={32}`
- [ ] Keep color styling using `sx` prop (Lucide supports it with emotion)
- [ ] Test visual appearance in browser
- [ ] Verify hover states and interactions

## Size Conversion Guide

| MUI Sizing | Lucide Size |
|------------|-------------|
| `fontSize="small"` | `size={16}` or `size={18}` |
| `sx={{ fontSize: 12 }}` | `size={12}` |
| `sx={{ fontSize: 13 }}` | `size={13}` |
| `sx={{ fontSize: 14 }}` | `size={14}` |
| `sx={{ fontSize: 18 }}` | `size={18}` |
| `sx={{ fontSize: 20 }}` | `size={20}` |
| `fontSize="medium"` (default) | `size={24}` |
| `fontSize="large"` | `size={32}` |
| `sx={{ fontSize: 48 }}` | `size={48}` |

## Common Patterns

### Status Icons
```tsx
// Before
<CheckCircleIcon sx={{ fontSize: 18, color: 'success.main' }} />
<CancelIcon sx={{ fontSize: 18, color: 'error.main' }} />
<WarningAmberIcon sx={{ fontSize: 18, color: '#d29922' }} />

// After
<CheckCircle size={18} sx={{ color: 'success.main' }} />
<XCircle size={18} sx={{ color: 'error.main' }} />
<AlertTriangle size={18} sx={{ color: '#d29922' }} />
```

### Navigation Icons
```tsx
// Before
<MonitorHeartIcon />
<FactCheckIcon />
<NotificationsIcon />

// After
<HeartPulse size={24} />
<ClipboardCheck size={24} />
<Bell size={24} />
```

### Action Buttons
```tsx
// Before
<IconButton>
  <EditIcon fontSize="small" />
</IconButton>

// After
<IconButton>
  <Pencil size={18} />
</IconButton>
```

## Testing After Migration

### Visual Checks
1. All icons render correctly
2. Icon sizes are consistent with design
3. Colors match the theme
4. Hover states work properly
5. Empty states look correct

### Functional Tests
1. Run test suite: `npm run test`
2. Build production: `npm run build`
3. Start dev server: `npm run dev`
4. Navigate through all pages
5. Test interactive features

## Post-Migration Cleanup

After all files are migrated:

1. Remove `@mui/icons-material` from `package.json`
2. Run `npm install` to update lockfile
3. Verify bundle size reduction
4. Update any icon-related documentation

## Troubleshooting

### Icon Not Found
Some MUI icons may not have direct Lucide equivalents. Check the [Lucide icon directory](https://lucide.dev/icons) for alternatives.

### Size Looks Wrong
Lucide icons have a default stroke width of 2. If icons look too thick or thin, adjust with:
```tsx
<Icon size={18} strokeWidth={1.5} />
```

### Color Not Applying
Ensure you're using the `sx` prop for MUI theme colors:
```tsx
<Icon size={18} sx={{ color: 'success.main' }} />
```

## Resources

- [Lucide React Documentation](https://lucide.dev/guide/packages/lucide-react)
- [Lucide Icon Directory](https://lucide.dev/icons)
- [Migration PR](link-to-pr-when-created)
