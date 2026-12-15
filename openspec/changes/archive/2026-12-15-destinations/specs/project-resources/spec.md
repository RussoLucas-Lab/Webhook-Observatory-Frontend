## REMOVED Requirements

### Requirement: Creating endpoints and destinations through the API
**Reason**: Destinations can now be created in the app, as endpoints already can. No step of the setup needs a hand-written API
request any more.
**Migration**: The "New destination" button is specified in `destination-create`, and the guide's button in `project-setup-guide`
("Destination step action"), which also says that the guide shows no API request. The API itself doesn't change.
