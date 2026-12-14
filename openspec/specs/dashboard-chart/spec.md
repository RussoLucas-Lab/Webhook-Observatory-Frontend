# dashboard-chart Specification

## Purpose
The dashboard's chart of deliveries and events per time bucket, with its table view.
## Requirements
### Requirement: Series to chart data
A pure function SHALL turn a `StatsTimeseries` into one item per bucket, in the same order, with:
- the bucket's start, the events received, the delivery total and the six status counts
- `succeeded`, `retry_scheduled`, `dead_letter`, and `other` = the total minus those three
- `partial`: true when the bucket starts before the response's `from` or ends after its `to`

#### Scenario: Sample series
- **WHEN** the input is the sample of EXPLORE §12
- **THEN** the third item has succeeded 6, retry scheduled 2, dead letter 2, other 2 and events 6, the second is all zeros,
  and no item is partial

#### Scenario: Unaligned window
- **WHEN** the window is 14:30 to 14:30 of the next day, by hour
- **THEN** there are 25 items, and only the first and the last are partial

#### Scenario: Window ends on a bound
- **WHEN** the window starts at 14:30 and ends at 18:00
- **THEN** only the first item is partial

#### Scenario: Single bucket
- **WHEN** the window starts and ends inside the same bucket
- **THEN** there is one item, and it is partial

### Requirement: Stacked deliveries with an events line
The chart SHALL show one bar per bucket, stacked from the baseline as Succeeded, Other, Retry scheduled and Dead letter,
and the events received as a line, on a single axis of whole numbers.
- Colours SHALL come from the status map's tones and other CSS variables only. Adjacent segments SHALL have a visible gap.
- A legend SHALL name every series. Status series SHALL use the label and icon of the status map.
- Partial buckets SHALL be faded.
- The chart SHALL NOT animate.

#### Scenario: Legend
- **WHEN** the chart is shown
- **THEN** the legend has Succeeded, Other, Retry scheduled, Dead letter and Events received

#### Scenario: Partial buckets
- **WHEN** the first and last buckets are partial
- **THEN** their bars are faded, and the others are not

### Requirement: UTC title and axis
The title SHALL be "Deliveries per hour" or "Deliveries per day", from the response's `bucket`, and SHALL say that times
are in UTC. The axis SHALL label the first and last buckets, with "partial" when they are, and between them regular UTC
marks: hours divisible by 3 up to 48 hourly buckets, midnights above that, and every day for daily buckets. Labels SHALL
NOT overlap.

#### Scenario: A week by hour
- **WHEN** the window is 7d by hour
- **THEN** the marks between the ends are dates at UTC midnight

#### Scenario: Other time zone
- **WHEN** the browser's time zone is UTC−3 and a bucket starts at `2026-12-10T14:00:00Z`
- **THEN** its label is `14:00`

### Requirement: Counting note
The card SHALL explain that deliveries are counted by their current status in the bucket where they were created, that
recent buckets change while retries run, that faded bars are partial, and which statuses "Other" includes.

#### Scenario: Note shown
- **WHEN** the chart or the table is shown
- **THEN** the note is visible as text, not only in a tooltip

### Requirement: Bucket tooltip
Pointing at a bucket, or moving to it with the keyboard, SHALL show its start in UTC, "partial" when it is, the events
received, the delivery total and the six status counts with their labels.

#### Scenario: Keyboard
- **WHEN** the chart has the focus and the user presses the right arrow key
- **THEN** the tooltip moves to the next bucket, and its content is announced politely

### Requirement: Table view
A Chart / Table switch SHALL show the same buckets as a table: start, events received, the six statuses and the total,
with "partial" written on partial buckets. The chart SHALL have an accessible name. The switch SHALL NOT change the URL or
send a request.

#### Scenario: Same numbers
- **WHEN** the user selects Table
- **THEN** there is one row per bucket with column headers, and the counts are those of the response

### Requirement: Chart states
The chart card SHALL load and fail on its own:
- **Loading:** a skeleton as high as the chart
- **Empty:** "No activity in this window" when no bucket has events or deliveries
- **First request failed:** `ErrorState` with the problem's `detail`, the request id and Retry
- **Poll failed:** the data stays and no error is shown

#### Scenario: No activity
- **WHEN** every bucket is zero
- **THEN** "No activity in this window" is shown instead of an empty chart

#### Scenario: Validation error
- **WHEN** the series answers 422
- **THEN** the card shows the server's `detail`, and the KPIs are not affected

### Requirement: Charting code stays out of other screens
The charting library SHALL be loaded only with the Dashboard route.

#### Scenario: Production build
- **WHEN** `npm run build` completes
- **THEN** the entry chunk and the chunks of the other routes don't contain Recharts

