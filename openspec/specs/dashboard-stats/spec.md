# dashboard-stats Specification

## Purpose
The dashboard's statistics requests and KPI row.
## Requirements
### Requirement: Statistics requests
The dashboard SHALL request `GET /api/v1/stats/overview` and `GET /api/v1/stats/timeseries` with the active filter, and
the series also with `bucket`. `from` SHALL be the current time minus the window, computed for each request and sent with
`Z`. `to` SHALL NOT be sent. Query keys SHALL contain the window's name and never a timestamp. Overview requests with the
same window and filter SHALL share one cache entry with the Deliveries list's dead-letter count.

#### Scenario: Stable key over a moving window
- **WHEN** the dashboard is polled several times while the clock advances
- **THEN** each request has a later `from`, and the cache still holds one overview entry and one series entry

#### Scenario: Filter sent
- **WHEN** an endpoint is selected
- **THEN** both requests have that `endpoint_id` and no `destination_id`

### Requirement: Statistics polling
While Live is on and the browser tab is visible, both requests SHALL be repeated about every 15 s. With Live off they
SHALL NOT be polled, but a change of window, bucket or filter SHALL still request the data it needs. The screen SHALL
report to the Live context the older of the two latest statistics updates.

#### Scenario: Live off
- **WHEN** the user turns Live off and waits
- **THEN** no statistics request is sent until Live is turned on or a control changes

#### Scenario: Reported update
- **WHEN** the overview was updated at 10:00:07 and the series at 10:00:00
- **THEN** the screen reports 10:00:00

### Requirement: Previous data during a change
After a change of window, bucket or filter, the KPIs and the chart SHALL keep the previous data, dimmed and marked as
busy, until the new data arrives. Text that describes the data SHALL match the data shown. A poll SHALL NOT dim anything.
If the new request fails, the block SHALL show its error instead of the previous data.

#### Scenario: Change of window
- **WHEN** the user goes from 24h to 7d
- **THEN** the 24h numbers stay, dimmed, without a skeleton, until the 7d numbers replace them

#### Scenario: New request fails
- **WHEN** the request for the new window answers 500
- **THEN** the block shows the error, and the old numbers are gone

### Requirement: KPI row
The screen SHALL show six KPIs from the overview, each with a label, a value and a second line where it applies:
- **Events received:** `events_received`. With a destination filter, the second line SHALL say that they were routed to it.
- **Success rate:** `success_rate` as a percentage
- **Dead letters:** `by_status.dead_letter`, in the dead tone only above zero
- **Open deliveries:** the sum of `pending`, `processing` and `retry_scheduled`, with the three counts
- **Retries:** `attempts.retries`, with `attempts.total` and the ratio, or "no attempts" when the total is 0
- **Latency:** `latency_ms.avg`, with `p95` and `sample_count` shown subtly

A `null` value SHALL be shown as "—", never as 0. Abbreviations SHALL have a full text for assistive technology.

#### Scenario: Sample overview
- **WHEN** the overview is the sample of EXPLORE §12
- **THEN** the KPIs show `128`, `96.1%`, `9`, `8`, `51` with "of 287 attempts · 17.8%", and `182 ms` with
  "p95 941 ms · n=284"

#### Scenario: Empty window
- **WHEN** every count is 0 and `success_rate`, `avg` and `p95` are `null`
- **THEN** the success rate and the latency show "—", retries show "no attempts", the counts show `0`, and nothing is
  shown in the dead tone

### Requirement: KPI states
The KPI row SHALL load and fail on its own: skeleton tiles on the first load, and `ErrorState` with the problem's
`detail`, the request id and Retry when the first request fails. A failed poll SHALL keep the data and show no error.

#### Scenario: Only the overview fails
- **WHEN** the overview answers 500 with request id `req-1` and the other requests succeed
- **THEN** the KPI row shows the error with `req-1` and Retry, and the chart and the dead letters are shown

#### Scenario: Poll fails
- **WHEN** the KPIs are shown and a poll answers 500
- **THEN** the KPIs stay and no error is shown

