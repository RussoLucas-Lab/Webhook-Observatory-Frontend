# destination-settings Specification

## Purpose
Editing a destination: the form, which fields are sent, saving and the write-only auth header.
## Requirements
### Requirement: Edit form
The destination's screen SHALL show a form with the name, the URL (in monospace), the timeout, the maximum number of attempts and
the auth header, filled with the current values, and the button "Save changes". The field rules of creating a destination SHALL
apply. While a value differs from the saved one, "Discard changes" SHALL be available and SHALL restore the saved values without
a request.

The help texts SHALL say that a new URL, timeout or auth header applies to the next attempt of existing deliveries, and that a
new maximum applies only to new deliveries. When an auth header is set, the URL's help SHALL say that it is also sent to a new
URL.

#### Scenario: Current values
- **WHEN** the destination "Billing" of EXPLORE §12 is shown
- **THEN** the form has "Billing", `https://hooks.example.com/billing`, `10000`, `5` and the header name `Authorization`

#### Scenario: Discard
- **WHEN** the user changes the URL, types an auth header value and activates "Discard changes"
- **THEN** the saved URL is shown, the value is empty, and no request is sent

### Requirement: Form follows the saved destination
The form SHALL follow the destination when it changes while the form is shown, by a refetch or another action of the screen. Each
field that the user hasn't changed SHALL show the new value, and each field that they have changed SHALL keep the typed text.

#### Scenario: Refetch while editing
- **WHEN** the user has typed a new name, and a refetch brings another timeout
- **THEN** the typed name stays, the form shows the new timeout, and saving sends only the name

### Requirement: Only changed destination fields are sent
Saving SHALL send `PATCH /api/v1/destinations/<id>` with only the fields that the user changed. `url` in particular SHALL be sent
only when it changed. `name`, `url`, `timeout_ms` and `max_attempts` SHALL never be sent as `null`, and `auth_header` SHALL be `null`
only when removing it. When nothing changed, no request SHALL be sent and the form SHALL say that there are no changes.

#### Scenario: Only the timeout
- **WHEN** the user changes the timeout from `10000` to `5000`
- **THEN** the body is `{"timeout_ms":5000}`

#### Scenario: Only the URL
- **WHEN** the user changes the URL to `https://hooks.example.com/billing/v2`
- **THEN** the body is `{"url":"https://hooks.example.com/billing/v2"}`

#### Scenario: Back to the saved value
- **WHEN** the user changes the URL, types the saved one again, and saves
- **THEN** no request is sent and "No changes to save" is shown

#### Scenario: Untouched name with spaces
- **WHEN** the saved name is `"Billing "` and the user changes only the maximum
- **THEN** the body has no `name`

### Requirement: Saving a destination
While the request runs, the button SHALL say "Checking DNS…" when the body has a `url`, with a text that this can take about 3 s,
and "Saving…" otherwise. The fields SHALL be read-only, and no other change of the destination SHALL be started. On success the
form SHALL show the API's response with an empty auth header value, and say "Saved" until the next edit. The focus SHALL stay
where it was.

Errors SHALL be shown in the form as when creating a destination, keeping what was typed, except:
- no response: the warning SHALL say that saving again is safe, and the destination SHALL be requested again
- 404: "Destination not found" SHALL be shown

#### Scenario: Pending with a URL
- **WHEN** the user saves a new URL and the API hasn't answered
- **THEN** the button says "Checking DNS…", the fields can't be edited, and activating it again sends nothing

#### Scenario: Pending without a URL
- **WHEN** the user saves only a new name and the API hasn't answered
- **THEN** the button says "Saving…"

#### Scenario: URL rejected
- **WHEN** the API answers 422 with `loc ["body","url"]` and "URL port is not allowed"
- **THEN** that message is under the URL, which has the focus, and the typed text is still there

#### Scenario: Older read in progress
- **WHEN** a GET of the destination started before the PATCH is answered after it
- **THEN** the screen keeps the PATCH's values

### Requirement: Auth header is write-only
When `has_auth_header` is true, the form SHALL show the header's name and "•••• set" for its value, with an always empty input to
replace it. Nothing SHALL suggest that the value can be read. An empty value with an unchanged name SHALL keep the header.

The API stores the name and the value together, so changing the name SHALL require the value again, and the message SHALL say so.
An emptied name SHALL show an error that points to "Remove". The value's input SHALL ask the browser not to fill in a saved
password.

#### Scenario: Kept
- **WHEN** the destination has a header and the user saves only another URL
- **THEN** the body has no `auth_header`

#### Scenario: Replaced
- **WHEN** the user types `Bearer new` in the value and saves
- **THEN** the body is `{"auth_header":{"name":"Authorization","value":"Bearer new"}}`, and the input is empty afterwards

#### Scenario: Name without the value
- **WHEN** the user changes the header name to `X-Api-Key` and leaves the value empty
- **THEN** the value shows an error and no request is sent

#### Scenario: Set for the first time
- **WHEN** a destination without a header gets `X-Api-Key` and the value `k1`
- **THEN** the body is `{"auth_header":{"name":"X-Api-Key","value":"k1"}}`, and then "•••• set" and "Remove" are shown

#### Scenario: Not cached
- **WHEN** a save with a header value has ended, with success or with a 422
- **THEN** the value is neither in the query cache nor in the mutation cache

### Requirement: Removing the auth header
While an auth header is set, "Remove" SHALL ask for confirmation, saying that requests will be sent without it and that its value
can't be recovered. Confirming SHALL send one PATCH with exactly `{"auth_header":null}`. Unsaved changes in the other fields SHALL
stay in the form. Afterwards the focus SHALL be on the header's name.

#### Scenario: Confirmed
- **WHEN** the user confirms and the API answers 200
- **THEN** the body was `{"auth_header":null}`, both inputs are empty, and "•••• set" and "Remove" are gone

#### Scenario: Dismissed
- **WHEN** the user dismisses the confirmation
- **THEN** no request is sent and the focus is on "Remove"

