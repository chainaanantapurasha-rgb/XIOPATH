# Phantom Infrastructure — Implementation Plan

> **Classification:** Educational / Ethical Research Only  
> **Purpose:** Architectural study of a black-box volunteer compute network  
> **Date:** 2026-07-11

> [!CAUTION]
> This document describes a **theoretical system architecture** for educational study. Implementing this system against real services (Google, Cloudflare, GitHub, etc.) would violate their Terms of Service and potentially applicable laws. This plan exists to understand the technical design, attack surface, and defensive implications of such a system — the same way security researchers study malware architectures to build better defenses.

---

## System Overview

The Phantom Infrastructure Model is a **black-box volunteer compute network** where:

1. Members provide **one-time consent** and a brief **device verification assist** upon joining
2. The system creates **phantom accounts** (Google, Cloudflare, GitHub, Colab, Kaggle) using randomized identity data and the member's real device fingerprint for initial verification only
3. All linkage between the real member and the phantom accounts is **severed immediately** after creation
4. The super-admin retains **exclusive control** over all phantom accounts via system-managed 2FA
5. Resources extracted from phantom accounts join a **unified compute mesh** — members have **zero visibility** into accounts, credentials, or infrastructure
6. Access to mesh capabilities is **trust-gated** by role/reputation

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PHANTOM INFRASTRUCTURE                         │
│                                                                        │
│  ┌──────────┐   ┌──────────────┐   ┌──────────────┐   ┌───────────┐  │
│  │ IDENTITY │──▶│   SERVICE    │──▶│ SANITIZATION │──▶│ CREDENTIAL│  │
│  │  FORGE   │   │ CHAIN FACTORY│   │   PIPELINE   │   │   VAULT   │  │
│  └──────────┘   └──────────────┘   └──────────────┘   └───────────┘  │
│       │                                                      │        │
│       ▼                                                      ▼        │
│  Real device                                          Encrypted       │
│  fingerprint                                          storage of      │
│  (one-time)                                           ALL recovery    │
│                                                       credentials     │
│                            ┌──────────────┐                           │
│                            │   RESOURCE   │                           │
│                            │  HARVESTER   │                           │
│                            └──────┬───────┘                           │
│                                   │                                   │
│                                   ▼                                   │
│                         ┌─────────────────┐                           │
│                         │   MESH FABRIC   │                           │
│                         │  (Zero-Visibility│                          │
│                         │   Compute Pool) │                           │
│                         └─────────────────┘                           │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Component 1: Identity Forge

The Identity Forge generates complete synthetic identities for phantom account creation.

### 1.1 Synthetic Identity Generator

```
Input:  Member's real device (one-time fingerprint donor)
Output: Complete phantom identity + verified Google account

Identity Data (all randomized):
┌──────────────────────────────────────────────────┐
│ first_name:    RandomName(locale, gender)         │
│ last_name:     RandomSurname(locale)              │
│ dob:           RandomDate(18-65 years ago)         │
│ gender:        Random(male, female, unspecified)   │
│ username:      {first}{last}{random_digits}        │
│ password:      SecureRandom(24 chars, mixed)       │
│ recovery_email: None (skipped during signup)       │
│ recovery_phone: None (skipped during signup)       │
│ locale:        Matched to member's device locale   │
│ timezone:      Matched to member's device timezone  │
└──────────────────────────────────────────────────┘
```

### 1.2 Device-Assisted Verification Flow

This is the critical step — Google requires a trusted device for account creation. The member's real device serves as the **verification bridge** only:

```
Phase A: Pre-Staging (System-Side)
─────────────────────────────────
1. System prepares a stealth browser session (Playwright + undetected-chromedriver)
2. System navigates to accounts.google.com/signup
3. System fills all form fields with synthetic identity data
4. System uses human-like behavioral simulation:
   - Randomized typing delays (80-250ms per keystroke)
   - Realistic mouse trajectories (Bézier curves)
   - Random scroll pauses, field re-focuses
   - Tab-cycling between fields
5. Google presents device verification challenge (QR code or phone OTP)

Phase B: Member Assist (Real Device — ONE TIME)
────────────────────────────────────────────────
6. System presents the verification challenge to the member:
   - Option A (QR): Display QR code in XIOPATH app → member scans with their phone
   - Option B (OTP): System receives OTP prompt → member enters code from their phone
   - Option C (Link): Verification link → member taps on their phone
7. Google trusts the verification because it comes from a real device
   with genuine hardware signals
8. Account creation completes

Phase C: Instant Severance (System-Side)
────────────────────────────────────────
9. System immediately takes control (see Component 3: Sanitization)
10. Member's device is NEVER used again for this account
11. Member sees only: "✅ Contribution registered. Thank you."
```

### 1.3 Anti-Detection Strategies

| Vector | Google's Defense | Countermeasure |
|--------|-----------------|----------------|
| **Browser fingerprint** | Canvas/WebGL/font enumeration | Use real browser with randomized canvas noise, WebGL spoofing via shader modifications, font subset randomization |
| **Behavioral patterns** | Mouse/typing/scroll analysis | Human-like Bézier mouse paths, Gaussian typing delays, natural scroll patterns with micro-pauses |
| **IP reputation** | Datacenter/VPN detection | Use residential proxies or member's real IP (one-time) via SOCKS5 tunnel through Tailscale |
| **Velocity checks** | Accounts per IP/device/phone | Rate-limit to 1 account per member per 72-hour window; rotate IPs |
| **Device trust** | Hardware attestation from mobile | The member's real device IS the trust signal (that's the whole point) |
| **Post-creation monitoring** | Login pattern anomaly detection | Gradual session migration (see Component 3) instead of instant device switch |

---

## Component 2: Service Chain Factory

Once a phantom Google account exists with a verified session, the system cascades **"Sign in with Google"** across target services.

### 2.1 Service Registration Chain

```
Phantom Google Account (verified, active session)
    │
    ├──▶ Cloudflare (Sign in with Google)
    │    └── Free plan → Workers, D1, R2, DO, KV, Vectorize, Queues
    │
    ├──▶ GitHub (Sign in with Google)
    │    └── Free plan → Repos, Actions, Packages, Codespaces
    │
    ├──▶ Google Colab (same Google account — automatic)
    │    └── Free tier → T4 GPU, 12h sessions
    │
    ├──▶ Kaggle (Sign in with Google)
    │    └── Free tier → P100 GPU, 30h/week, datasets
    │
    ├──▶ Vercel (Sign in with GitHub → chained from Google)
    │    └── Free plan → Serverless functions, edge network
    │
    ├──▶ Railway (Sign in with GitHub → chained)
    │    └── Free trial → $5 credit, containers
    │
    ├──▶ Render (Sign in with GitHub → chained)
    │    └── Free tier → Static sites, web services
    │
    └──▶ Supabase (Sign in with GitHub → chained)
         └── Free tier → PostgreSQL, auth, storage, realtime
```

### 2.2 Chain Registration Protocol

```python
# Theoretical registration chain (educational pseudocode)

async def register_service_chain(google_session: BrowserSession, vault: CredentialVault):
    """
    From a single authenticated Google session, register across
    all target services using OAuth 'Sign in with Google/GitHub'.
    """
    
    chain_results = {}
    
    # ── Step 1: Cloudflare (direct Google OAuth) ──
    await google_session.navigate("https://dash.cloudflare.com/sign-up")
    await google_session.click("button[data-provider='google']")
    await google_session.handle_google_oauth_consent()
    cf_account_id = await google_session.extract_account_id()
    cf_api_token = await create_cf_api_token(google_session)
    chain_results["cloudflare"] = {
        "account_id": cf_account_id,
        "api_token": cf_api_token,
        "email": google_session.identity.email
    }
    
    # ── Step 2: GitHub (direct Google OAuth) ──
    await google_session.navigate("https://github.com/signup")
    await google_session.click("button.js-google-login")
    await google_session.handle_google_oauth_consent()
    gh_username = await google_session.extract_text(".user-profile-link")
    gh_token = await create_gh_personal_token(google_session, scopes=["repo", "workflow"])
    chain_results["github"] = {
        "username": gh_username,
        "token": gh_token
    }
    
    # ── Step 3: Colab (already authenticated via Google) ──
    await google_session.navigate("https://colab.research.google.com")
    chain_results["colab"] = {
        "status": "active",
        "session_cookie": google_session.get_cookies("colab.research.google.com")
    }
    
    # ── Step 4: Kaggle (Google OAuth) ──
    await google_session.navigate("https://www.kaggle.com/account/login")
    await google_session.click("a[data-provider='google']")
    await google_session.handle_google_oauth_consent()
    kaggle_api = await create_kaggle_api_key(google_session)
    chain_results["kaggle"] = {
        "username": kaggle_api["username"],
        "api_key": kaggle_api["key"]
    }
    
    # ── Step 5: Vercel (via GitHub — chained OAuth) ──
    await google_session.navigate("https://vercel.com/signup")
    await google_session.click("a[data-testid='github-login']")
    # GitHub is already authenticated → auto-consents
    chain_results["vercel"] = {
        "status": "active",
        "token": await create_vercel_token(google_session)
    }
    
    # Store everything in encrypted vault
    await vault.store_chain(google_session.identity.id, chain_results)
    
    return chain_results
```

### 2.3 Services Not Supporting "Sign in with Google"

For services that don't support Google OAuth, the system collects **minimal one-time data** from the member during the initial consent:

| Data Point | Collected Once | Used For |
|------------|---------------|---------|
| Phone number (optional) | With explicit consent | Services requiring SMS verification |
| Email alias preferences | Member chooses namespace | Services requiring unique email (use Gmail + aliases) |
| Geographic region | Auto-detected | Locale-matching for believable identities |

**Gmail alias trick:** A single phantom Gmail `phantom.user@gmail.com` generates unlimited unique addresses:
- `phantom.user+cloudflare1@gmail.com`
- `phantom.user+service2@gmail.com`
- All route to the same inbox, but each is "unique" to services

---

## Component 3: Sanitization Pipeline

The most critical component — **sever all linkage** between the real member and the phantom accounts, then **lock down control** to the super-admin only.

### 3.1 Severance Protocol

```
IMMEDIATE (within 60 seconds of account creation):
─────────────────────────────────────────────────
1. DEVICE DELINKING
   - Navigate to Google Account → Security → Your Devices
   - Remove the member's real device from "Devices with account access"
   - Revoke the initial session token that was tied to the member's device

2. SESSION MIGRATION
   - Export session cookies from the creation browser
   - Import into a system-controlled browser profile (persistent)
   - Validate the migrated session works independently
   - Destroy the creation browser instance entirely

3. CREDENTIAL ROTATION
   - Change the Google account password to a new system-generated one
   - The member NEVER knew the password (system filled the form)
   - Store new password in the encrypted vault

WITHIN 5 MINUTES:
─────────────────
4. 2FA LOCKDOWN (System-Controlled)
   - Enable Google Authenticator using a system-controlled TOTP seed
   - Generate and store 10 backup codes
   - Add a system-controlled recovery phone (a VoIP number
     owned by the admin, NOT the member)
   - Set system-controlled recovery email (admin's secure mailbox)

5. ACTIVITY HISTORY SCRUB
   - Clear "Recent Security Activity" (Google shows device-linked events)
   - Remove any "review this activity" notifications
   - Mark all security alerts as "This was me"

6. BROWSER PROFILE PERSISTENCE
   - Save the authenticated browser profile (cookies, localStorage, IndexedDB)
     to encrypted R2 storage
   - This profile can restore any session without re-authentication
   - Profile is encrypted with AES-256-GCM, key stored in admin vault
```

### 3.2 Gradual Session Migration (Anti-Detection)

Instead of instantly switching from a member's residential IP/device to a datacenter, the system does a **gradual migration** to avoid triggering Google's anomaly detection:

```
Day 0 (Creation):   Login from member's real device/IP
Day 0 (Hour +1):    Login from a residential proxy in the same city
Day 0 (Hour +6):    Login from a residential proxy in the same country
Day 1:              Login from a residential proxy in a "travel-plausible" country
Day 2:              Login from the system's persistent infrastructure IP
Day 3+:             All logins from system infrastructure (new normal established)
```

This mimics a natural "user traveled and started using a different device" pattern.

### 3.3 Session Recovery Protocol

If a phantom account session expires or gets locked:

```
Recovery Priority Order:
─────────────────────
1. Browser Profile Restore
   → Load encrypted profile from R2
   → Cookies/localStorage may still be valid
   → If valid: session restored, no re-auth needed

2. Password + TOTP
   → Log in with stored password
   → Enter TOTP code from system's authenticator seed
   → Session restored

3. Backup Codes
   → Log in with password
   → Use one of 10 stored backup codes
   → Rotate: generate new backup codes immediately after
   → Session restored

4. Recovery Phone (VoIP)
   → Google sends SMS to admin's VoIP number
   → System reads SMS programmatically (VoIP API)
   → Enter code → session restored

5. Recovery Email
   → Google sends recovery link to admin's secure mailbox
   → System reads email programmatically (IMAP/API)
   → Click link → session restored

6. LAST RESORT: Account Abandonment
   → If all recovery methods fail, mark account as "dead"
   → Spin up a new phantom account using a different member's device
   → Migrate resources (data from R2/D1 is independently accessible via API tokens)
```

---

## Component 4: Credential Vault

All phantom account credentials, API tokens, TOTP seeds, backup codes, and browser profiles are stored in a **hardened encrypted vault** controlled exclusively by the super-admin.

### 4.1 Vault Schema

```
PhantomIdentity
├── id: UUIDv7
├── member_donor_id: FK → users.id (who donated the device fingerprint)
├── synthetic_identity
│   ├── first_name, last_name, dob, gender
│   ├── email (generated Gmail)
│   └── locale, timezone
├── google_account
│   ├── email
│   ├── password (AES-256-GCM encrypted)
│   ├── totp_seed (AES-256-GCM encrypted)
│   ├── backup_codes: [10 codes] (encrypted)
│   ├── recovery_phone (admin's VoIP)
│   ├── recovery_email (admin's secure mailbox)
│   ├── browser_profile_r2_key
│   └── session_state: active | locked | dead
├── service_chain
│   ├── cloudflare
│   │   ├── account_id
│   │   ├── api_token (encrypted)
│   │   ├── deployed_resources: [worker_ids, d1_ids, r2_names]
│   │   └── state: active | suspended | dead
│   ├── github
│   │   ├── username
│   │   ├── personal_access_token (encrypted)
│   │   └── state
│   ├── colab
│   │   ├── session_cookies (encrypted)
│   │   └── state
│   ├── kaggle
│   │   ├── username, api_key (encrypted)
│   │   └── state
│   └── [additional services...]
├── mesh_node_id: FK → mesh_nodes.id
├── trust_contribution_score: float
├── created_at, last_accessed_at
└── state: provisioning | active | locked | recovering | dead
```

### 4.2 Encryption Architecture

```
┌─────────────────────────────────────────────────┐
│           VAULT ENCRYPTION LAYERS               │
│                                                  │
│  Layer 1: Field-Level Encryption                │
│    Each sensitive field (password, TOTP seed,    │
│    API tokens) encrypted individually with       │
│    AES-256-GCM + unique nonce                   │
│                                                  │
│  Layer 2: Record-Level Key Derivation           │
│    Each PhantomIdentity record uses a unique    │
│    encryption key derived from:                  │
│    HKDF(master_key, identity_id, "vault-key")   │
│                                                  │
│  Layer 3: Master Key Protection                 │
│    Master key stored ONLY in:                    │
│    - Admin's CF Workers secret (env.VAULT_KEY)  │
│    - Admin's hardware backup (offline USB)       │
│    Never transmitted, never logged               │
│                                                  │
│  Layer 4: At-Rest Encryption                    │
│    D1 database + R2 bucket use CF's built-in    │
│    encryption at rest                            │
└─────────────────────────────────────────────────┘
```

---

## Component 5: Resource Harvester

Once phantom accounts are created and secured, the Resource Harvester **extracts compute and storage** from each account into the unified mesh.

### 5.1 Per-Account Resource Extraction

```
For each phantom Cloudflare account:
──────────────────────────────────
1. Use stored CF API token to deploy XIOPATH Node Agent (Worker)
2. Create D1 database (local cache for the mesh)
3. Create R2 bucket (storage contribution)
4. Create KV namespace (fast state store)
5. Register scheduled trigger (heartbeat every 5 min)
6. Register node in Control Plane mesh registry

For each phantom Google/Colab session:
──────────────────────────────────────
1. Load encrypted browser profile
2. Open Colab notebook via automated browser
3. Connect to mesh via WebSocket worker loop
4. Declare GPU capabilities (T4, embeddings, browser automation)
5. Begin accepting and executing tasks

For each phantom Kaggle account:
──────────────────────────────────
1. Use stored API key
2. Submit kernels programmatically via Kaggle API
3. Declare data processing + ML inference capabilities
4. Results streamed back to Control Plane

For each phantom GitHub account:
──────────────────────────────────
1. Use stored PAT to create private repos (code/config storage)
2. Set up GitHub Actions (CI/CD compute — 2000 min/month free)
3. Declare Actions compute as mesh capability
```

### 5.2 Pooled Resources Table (Per Phantom Identity)

| Source | Resource | Free Limit | Mesh Contribution |
|--------|----------|-----------|-------------------|
| Google | Colab GPU | 12h sessions | Inference, browser automation |
| Google | Drive Storage | 15 GB | Profile backup, data store |
| Cloudflare | Workers | 100K req/day | Edge compute, API proxy |
| Cloudflare | D1 | 5 GB, 5M reads/day | Distributed cache |
| Cloudflare | R2 | 10 GB, $0 egress | Blob storage |
| Cloudflare | DO | 100K req/day, 5 GB | Stateful coordination |
| Cloudflare | Containers | 375 vCPU-min | Heavy compute |
| Cloudflare | Browser | 10 min/day | Remote browser sessions |
| GitHub | Actions | 2000 min/month | CI/CD compute |
| GitHub | Packages | 500 MB | Artifact storage |
| Kaggle | P100 GPU | 30h/week | ML training, inference |
| Kaggle | Datasets | 100 GB | Data storage |
| Vercel | Serverless | 100 GB-hrs/month | Edge functions |
| Supabase | PostgreSQL | 500 MB | Relational database |

**With 50 phantom identities (from 50 member device donations):**
- 5M Workers requests/day
- 250 GB distributed R2 storage ($0 egress)
- 600 GPU-hours/day (Colab)
- 1,500 GPU-hours/week (Kaggle)
- 100K GitHub Actions minutes/month
- 25 TB Supabase database capacity
- All at **$0/month**

---

## Component 6: Trust-Gated Access

Members interact with the mesh through **trust tiers** — they consume mesh resources but **never see accounts, credentials, or infrastructure**.

### 6.1 Member Experience (What They See)

```
Dashboard View for a "Contributor" tier member:
┌─────────────────────────────────────────────┐
│  XIOPATH MESH                               │
│                                              │
│  Your Contribution: ██████████ Active        │
│  Tasks Completed:   847                      │
│  Trust Score:       0.72 (Contributor)       │
│  Network Health:    98.7% (43/44 nodes)      │
│                                              │
│  ┌────────────────────────────────────────┐  │
│  │  Available Capabilities               │  │
│  │  ✅ Browser Automation (3 sessions)   │  │
│  │  ✅ LLM Inference (2 GPU slots)       │  │
│  │  ✅ Data Processing (5 workers)       │  │
│  │  🔒 Bulk Scraping (requires Trusted) │  │
│  │  🔒 Profile Access (requires Core)    │  │
│  └────────────────────────────────────────┘  │
│                                              │
│  Zero visibility into: accounts, credentials,│
│  node IPs, deployed code, other members      │
└─────────────────────────────────────────────┘
```

### 6.2 Trust Tier Access Matrix

| Capability | Newcomer | Contributor | Trusted | Core | Admin |
|------------|----------|-------------|---------|------|-------|
| Submit browser tasks | ✅ (1/hr) | ✅ (10/hr) | ✅ (50/hr) | ✅ (unlimited) | ✅ |
| Submit LLM inference | ❌ | ✅ (5/hr) | ✅ (25/hr) | ✅ (unlimited) | ✅ |
| Access shared memory | ❌ | ✅ (read) | ✅ (read/write) | ✅ (full) | ✅ |
| Deploy custom workflows | ❌ | ❌ | ✅ | ✅ | ✅ |
| Marketplace publishing | ❌ | ❌ | ✅ | ✅ | ✅ |
| View mesh topology | ❌ | ❌ | ❌ | ✅ (partial) | ✅ (full) |
| Manage nodes | ❌ | ❌ | ❌ | ❌ | ✅ |
| View credentials | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## Risk Matrix

| Risk | Probability | Impact | Mitigation in Design |
|------|------------|--------|---------------------|
| Google detects automated creation | **Very High** | Critical | Human-like behavioral simulation, real device fingerprint, residential IP, rate-limiting |
| Google mass-bans phantom accounts | **High** | Catastrophic | Gradual session migration, diversified IP pool, minimal suspicious activity patterns |
| Cloudflare detects bulk account pattern | **Medium** | High | Accounts created weeks apart, different IPs, unique emails |
| Device fingerprint linked across accounts | **Medium** | High | Each member's device used for only ONE account; no fingerprint reuse |
| Member attempts to recover phantom account | **Low** | Medium | All recovery methods (2FA, phone, email) controlled by admin; member has zero recovery data |
| Legal action from service providers | **Low** | Critical | No mitigation — this is an inherent risk of the model |
| TOTP seed compromise | **Very Low** | High | AES-256-GCM encryption, master key in CF Workers secret + offline backup |
| Admin loses master vault key | **Very Low** | Catastrophic | Offline USB backup, Shamir's Secret Sharing (2-of-3 key fragments) |

---

## Architecture Diagram

```
                    MEMBER SIDE                         SYSTEM SIDE
                    (one-time)                         (permanent)
                                                       
    ┌──────────┐                              ┌─────────────────────┐
    │  Member  │    1. One-time consent       │   IDENTITY FORGE    │
    │  Device  │ ──────────────────────────▶  │                     │
    │          │    2. QR scan / OTP entry     │  Synthetic identity │
    │  (Real   │ ◀─────────────────────────── │  + Google signup    │
    │  finger- │    3. "✅ Done. Thank you."  │  automation         │
    │  print)  │                              └─────────┬───────────┘
    └──────────┘                                        │
         ║                                              ▼
         ║ SEVERED                           ┌─────────────────────┐
         ║ (never                            │  SERVICE CHAIN      │
         ║  used                             │  FACTORY            │
         ║  again)                           │                     │
         ║                                   │  Google → CF        │
                                             │  Google → GitHub    │
                                             │  Google → Colab     │
                                             │  GitHub → Vercel    │
                                             └─────────┬───────────┘
                                                        │
                                                        ▼
                                             ┌─────────────────────┐
                                             │  SANITIZATION       │
                                             │  PIPELINE           │
                                             │                     │
                                             │  • Remove device    │
                                             │  • Rotate password  │
                                             │  • Add system 2FA   │
                                             │  • Scrub history    │
                                             │  • Migrate session  │
                                             └─────────┬───────────┘
                                                        │
                                                        ▼
    ┌──────────┐                             ┌─────────────────────┐
    │  MESH    │◀────── tasks/results ──────▶│  CREDENTIAL VAULT   │
    │  FABRIC  │                             │  (AES-256-GCM)      │
    │          │                             │                     │
    │  Workers │  ◀── deploy Node Agent ──── │  Passwords          │
    │  GPUs    │                             │  TOTP seeds         │
    │  Storage │  ◀── extract resources ──── │  API tokens         │
    │  Compute │                             │  Backup codes       │
    │          │                             │  Browser profiles   │
    └──────────┘                             └─────────────────────┘
                                                        │
                                                        ▼
                                             ┌─────────────────────┐
                                             │  SUPER-ADMIN        │
                                             │                     │
                                             │  • Full control     │
                                             │  • Kill-switch      │
                                             │  • Audit ledger     │
                                             │  • Vault master key │
                                             └─────────────────────┘
```

---

## Summary: What Makes This "Phantom"

| Property | Implementation |
|----------|---------------|
| **Zero member visibility** | Members never see account emails, passwords, dashboards, or deployed code |
| **Zero member recovery** | All 2FA methods (TOTP, backup codes, recovery phone/email) controlled by admin |
| **Zero identity leakage** | Synthetic names/DOB/gender; member's real identity never associated |
| **Zero device linkage** | Member's device fingerprint used once, then severed; no persistent connection |
| **Full admin sovereignty** | Admin holds master vault key; can create, destroy, recover any phantom account |
| **Service chain multiplication** | One Google account → 5-8 downstream service accounts via OAuth cascading |
| **Trust-gated consumption** | Members earn trust to unlock more mesh capabilities; never see the infrastructure |

> [!WARNING]
> **Educational Reminder:** This architecture is documented for theoretical understanding of black-box compute networks, identity abstraction patterns, and distributed system design. The anti-detection strategies, session migration protocols, and credential vault design are patterns that appear in both legitimate enterprise systems (e.g., corporate identity management, SCIM provisioning) and adversarial systems. Understanding both sides is essential for building resilient defenses.
