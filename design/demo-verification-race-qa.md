# Static demo: abandoned After verification

Base: dev `eb28beb719a65857613dac0fd9b498a326a53e1e`.
Scope: `frontend/public/demo/index.html` only. No backend or live service.

The 1800 ms verification callback previously read `S.param` and any non-null
`S.after` when it fired, rather than the task and verification that started it.
Leaving completion and returning before the callback fired could therefore
complete a task without submitting a new After photo. A different current task
could receive the old result. Replaced callbacks could also credit twice.

UI reproduction to check manually: begin After verification, immediately leave
using the board tab, reopen completion on the same claimed task within 1.8 s,
and wait without selecting another photo. The old code's callback accepts the
fresh photo state and credits the task. The fixed code leaves photo selection open.

Automated reproduction:

```
node --test frontend/tests/demo-verification.test.mjs
```

The harness executes the actual inline demo script in Node VM, replacing only
rendering and the timer clock. Synthetic state models the navigation above.
Before the fix: ordinary second-roommate completion passes (95 -> 130), but
three regression cases fail: reopen, different task, replaced callback.
The replaced callback case produces 165 rather than 130. After the fix: 4/4 pass.
`git diff --check` passes.

The callback now checks the pending verification object's identity, original
task identity, active user, task status and claimant before any notifications
or awards. Existing toast/invite/photo-resource PR changes are not included.

Limits: no browser visual/keyboard test in this pass; no actual camera, model,
authentication, database, load test, or full mocked-application journey executed.
This result applies to the standalone `/demo` state machine, not the backend's
crediting logic. Existing Shared evidence reports independent backend exactly-once
checks; those results were read, not rerun here. No production, network API calls,
push, PR, deployment or merge was performed.
