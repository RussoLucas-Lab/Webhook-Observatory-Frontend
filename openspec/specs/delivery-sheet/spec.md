# delivery-sheet Specification

## Purpose
TBD - created by archiving change delivery-detail. Update Purpose after archive.
## Requirements
### Requirement: Sheet state in the URL
A host page SHALL show the delivery sheet when its URL has a `delivery` search parameter with a valid UUID. The event
detail, the Deliveries list, the Dashboard and the destination detail SHALL be host pages.
- Opening a delivery SHALL add the parameter with a new history entry and keep the page's other parameters.
- Closing (close button, Escape, outside click) SHALL go back to the entry the sheet was opened from. If the page was
  loaded with the parameter already present, closing SHALL remove the parameter by replacing the entry.
- A value that is not a UUID SHALL be ignored: no sheet and no request.

#### Scenario: Back closes the sheet
- **WHEN** the user opens a delivery from `/events/<id>?tab=headers` and presses the browser's Back
- **THEN** the sheet closes and the page is still at `?tab=headers`

#### Scenario: Close leaves no extra entry
- **WHEN** the user goes from the Events list to an event, opens the sheet, closes it and presses Back
- **THEN** the Events list is shown

#### Scenario: Deliveries list as host
- **WHEN** the user opens a delivery from `/deliveries?status=dead_letter` and closes the sheet
- **THEN** the URL is `/deliveries?status=dead_letter` again, and the list still has its loaded pages

#### Scenario: Shared link
- **WHEN** a connected user opens `/events/<id>?delivery=<delivery id>` directly and closes the sheet
- **THEN** the sheet was shown over the event, and closing it leaves `/events/<id>` without leaving the app

#### Scenario: Invalid value
- **WHEN** the URL has `?delivery=abc`
- **THEN** no sheet is shown and no delivery request is sent

#### Scenario: Dashboard as host
- **WHEN** the user opens a delivery from `/dashboard?window=7d` and closes the sheet
- **THEN** the URL is `/dashboard?window=7d` again, and the same window is shown

#### Scenario: Destination detail as host
- **WHEN** the user opens a delivery from `/destinations/<id>?status=dead_letter` and closes the sheet
- **THEN** the URL is `/destinations/<id>?status=dead_letter` again, and unsaved text in the destination's form is still there

### Requirement: Sheet layout
The sheet SHALL use the shadcn `Sheet` on the right side, 520 px wide and never wider than the viewport. The header,
metadata and banner SHALL stay at the top and the footer with Replay event at the bottom, while the timeline scrolls
between them. It SHALL use design tokens only, and its entry animation SHALL respect reduced motion.

The header SHALL include a close button and an "Open full page" link to `/deliveries/<id>`.

#### Scenario: Open full page
- **WHEN** the user activates "Open full page" in the sheet
- **THEN** the app navigates to `/deliveries/<id>`, which shows the same delivery

#### Scenario: States inside the sheet
- **WHEN** the delivery answers 404
- **THEN** the sheet shows the retention state and can be closed, and the page under it stays as it was

### Requirement: Sheet focus and layering
- The sheet SHALL be a modal dialog with an accessible name that includes the delivery's short id.
- Focus SHALL move into it when it opens, and back to the control that opened it when it closes. In the Deliveries list
  and in the destination detail, if that control no longer exists, the focus SHALL go to the selected status tab. In the
  Dashboard, it SHALL go to the "View all" link of "Needs attention".
- Dialogs opened from the sheet (cancel, replay) SHALL stack above it. Escape SHALL close only the topmost one.

#### Scenario: Focus returns to the row
- **WHEN** the user opens the sheet from a delivery row with the keyboard and presses Escape
- **THEN** the sheet closes and that row has the focus

#### Scenario: Row gone when the sheet closes
- **WHEN** the sheet was opened from the Pending tab, the delivery succeeds, its row leaves the list, and the user closes
  the sheet
- **THEN** the Pending tab has the focus

#### Scenario: Escape in a nested dialog
- **WHEN** the cancel confirmation is open above the sheet and the user presses Escape
- **THEN** only the confirmation closes

#### Scenario: Row pushed out of the dashboard
- **WHEN** the sheet was opened from "Needs attention", newer dead letters push its row out, and the user closes the sheet
- **THEN** the "View all" link has the focus

#### Scenario: Row gone from the destination's deliveries
- **WHEN** the sheet was opened from the destination's Pending tab, the delivery succeeds, its row leaves, and the user closes the
  sheet
- **THEN** the Pending tab of the destination's deliveries has the focus

