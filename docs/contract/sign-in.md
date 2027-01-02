# Sign-in

```mermaid
sequenceDiagram
  actor User
  participant PM as Password manager
  participant FE as Frontend
  participant BE as Backend
  FE->>BE: Read the data, with the session cookie if the browser holds one
  alt A session runs
    BE-->>FE: The data, and the session's 30 days start anew
  else No password is set
    BE-->>FE: UNINITIALIZED
    User->>FE: The API token and a new password on the setup screen
    FE->>BE: password.create, with the API token
    BE->>BE: Store the password's hash
  else No session runs
    BE-->>FE: UNAUTHORIZED
    alt With the passkey
      FE->>BE: session.requestPasskey
      BE-->>FE: A challenge, valid once and for 5 minutes
      FE->>PM: The challenge
      User->>PM: Confirms
      PM-->>FE: The challenge, signed with the passkey
      FE->>BE: session.createByPasskey
      BE->>BE: Check the signature with the stored public key, and the address against ORIGIN
    else With the password
      User->>FE: The password
      FE->>BE: session.create
      BE->>BE: Check the password, unless a wrong one came within the last second
    end
    BE->>BE: Store the hash of a new session's token
    BE-->>FE: The token in the cookie __Host-session
    FE->>BE: Read the data again
  end
```

The sign-in and setup screens replace every view and keep the address, which shows once the user is signed in.
The browser extension and the price fill send the API token with each call instead and have no session.

## Changing the password and the passkey

```mermaid
sequenceDiagram
  actor User
  participant PM as Password manager
  participant FE as Frontend's settings
  participant BE as Backend
  User->>FE: The current password, on opening the Security tab
  FE->>BE: password.check
  BE-->>FE: Right, so the tab shows the password and the passkey
  alt Change the password
    FE->>BE: password.update, with the current and the new password
    BE->>BE: Store the new hash and end every session
    BE-->>FE: A new session for this browser
  else Add the passkey
    FE->>BE: passkey.requestCreation, with the current password
    BE-->>FE: A challenge that only passkey.create takes
    FE->>PM: The challenge
    User->>PM: Confirms
    PM-->>FE: A new passkey's id and public key
    FE->>BE: passkey.create
    BE->>BE: Store them as the one passkey
  else Remove the passkey
    FE->>BE: passkey.remove, with the current password
  end
```

The backend checks the current password again with each change, which the tab keeps until the user leaves it.
[Resetting a forgotten password](../../CONTRIBUTING.md#reset-a-forgotten-password) takes the database.
