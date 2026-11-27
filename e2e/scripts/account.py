#!/usr/bin/env python3
"""The E2E customer on the real API, for the runner (e2e/run.sh). Standard library only.

  account.py facts          logs in and prints, as shell assignments, what the flows need to know:
                            the name, the running gift requests, the home reviews.
  account.py restore-name   sets the name back to E2E_NAME (after 08-profile-name stopped half-way).

The e-mail and password come from the environment (E2E_EMAIL, E2E_PASSWORD), never from the command
line, so they do not show in the process list. Nothing secret is printed.
"""
import json
import os
import shlex
import sys
import urllib.error
import urllib.request

API = os.environ.get("E2E_API_URL", "").rstrip("/")


def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Accept", "application/json")
    # The server's firewall refuses Python's default User-Agent (403).
    req.add_header("User-Agent", "nver-e2e/1.0")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            text = res.read().decode()
            return res.status, (json.loads(text) if text else None)
    except urllib.error.HTTPError as e:
        text = e.read().decode()
        try:
            return e.code, json.loads(text)
        except ValueError:
            return e.code, {"code": "UNKNOWN"}


def login():
    email, password = os.environ.get("E2E_EMAIL"), os.environ.get("E2E_PASSWORD")
    if not email or not password:
        sys.exit("E2E_EMAIL and E2E_PASSWORD are not set (see e2e/README.md).")
    status, body = call("POST", "/api/v1/auth/login", {"email": email, "password": password})
    if status != 200:
        code = (body or {}).get("code", status)
        sys.exit(f"The E2E customer cannot log in to {API}: {code}. Check the account in .env.local.")
    return body


def facts():
    session = login()
    token = session["accessToken"]
    _, me = call("GET", "/api/v1/users/me", token=token)
    _, requests = call("GET", "/api/v1/gift-requests", token=token)
    _, reviews = call("GET", "/api/v1/reviews/home", token=token)
    running = [r for r in requests["items"] if r.get("group") == "pending"]
    review_items = reviews["items"]
    name = me["fullName"]
    values = {
        "E2E_NAME": name,
        "E2E_FIRST_NAME": name.split()[0] if name.split() else name,
        "E2E_RUNNING_COUNT": str(len(running)),
        "E2E_REVIEW_COUNT": str(len(review_items)),
        "E2E_FIRST_REVIEW_NAME": review_items[0]["firstName"] if review_items else "",
    }
    call("POST", "/api/v1/auth/logout", {"refreshToken": session["refreshToken"]})
    for key, value in values.items():
        print(f"{key}={shlex.quote(value)}")


def restore_name():
    want = os.environ.get("E2E_NAME")
    if not want:
        return
    session = login()
    token = session["accessToken"]
    _, me = call("GET", "/api/v1/users/me", token=token)
    if me["fullName"] != want:
        status, _ = call("PATCH", "/api/v1/users/me", {"fullName": want}, token=token)
        print(f"Restored the E2E customer's name ({status}).")
    call("POST", "/api/v1/auth/logout", {"refreshToken": session["refreshToken"]})


if __name__ == "__main__":
    if not API:
        sys.exit("E2E_API_URL is not set.")
    {"facts": facts, "restore-name": restore_name}[sys.argv[1]]()
