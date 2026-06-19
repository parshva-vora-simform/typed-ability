# TypedAbility

Type-safe authorization for React teams. Define your resources and rules once — TypeScript enforces every permission check at compile time. Wrong actions, unknown resources, and misspelled condition fields are compile errors, not runtime bugs.

No CASL. No Zod. No external auth library.

```bash
npm run dev       # start dev server
npm run typecheck # run type checks (includes compile-time tests)
npm run build     # typecheck + production bundle
```

---

## Quick start

### 1. Define your resources

Everything flows from a single `AppSubjects` type in `src/demo/subjects.ts`. This is the only place you declare what resources exist, what actions they support, and what their runtime shape looks like.

```ts
export type AppSubjects = {
  Post: {
    shape: { id: string; authorId: string; published: boolean; views: number };
    actions: "read" | "create" | "update" | "delete" | "publish";
  };
  Comment: {
    shape: { id: string; postId: string; authorId: string; flagged: boolean };
    actions: "read" | "create" | "delete" | "flag";
  };
};
```

### 2. Define rules per user

```ts
const ability = defineAbility<AppSubjects>();

export function buildAbilityFor(user: User) {
  return ability.rules((can, cannot) => {
    can("read", "Post", { published: true });   // condition typed against Post shape
    can("update", "Post", { authorId: user.id });
    can("delete", "Comment", { authorId: user.id });
    cannot("delete", "Post", { authorId: { $ne: user.id } }); // $ne typed against string

    if (user.role === "admin") {
      can("manage", "Post");    // "manage" = all actions on Post
      can("manage", "Comment");
    }
  });
}
```

`cannot` is an absolute veto — it wins over any matching `can` rule.

### 3. Provide the ability

Wrap your app with `<AbilityProvider>` and rebuild it when the user changes:

```tsx
function App() {
  const [user, setUser] = useState(currentUser);
  const ability = useMemo(() => buildAbilityFor(user), [user]);

  return (
    <AbilityProvider ability={ability}>
      <YourApp />
    </AbilityProvider>
  );
}
```

### 4. Guard components

```tsx
// Show children only if allowed. `a` constrains `I` to that resource's actions.
<Can<AppSubjects, "Post"> I="delete" a="Post" this={post}>
  <button>Delete</button>
</Can>

// Render-prop: always renders, passes a boolean
<Can<AppSubjects, "Post"> I="manage" a="Post">
  {(isAdmin) => isAdmin ? <AdminBadge /> : null}
</Can>

// Fallback when denied
<Can<AppSubjects, "Post"> I="update" a="Post" this={post} fallback={<span>Read only</span>}>
  <EditButton />
</Can>
```

### 5. Guard routes / pages

```tsx
// protect() takes a typed "Resource:action" permission string
export const AdminPage = protect<AppSubjects>("Post:manage")(AdminPageComponent);

// "Widget:read" or "Post:frobnicate" would be compile errors
```

### 6. Check in hooks

```tsx
// Boolean hook — all types inferred
const canEdit = useCan<AppSubjects, "Post">("update", "Post", post);

// Inline check
const ability = useAbility<AppSubjects>();
const allowed = ability.can("publish", "Post", post);
```

---

## Conditions and operators

Conditions are typed against the resource's shape — unknown field names are compile errors.

```ts
// Plain equality
can("read", "Post", { authorId: user.id });

// Comparison operators — $gt/$lt/$gte/$lte only available on number | Date fields
can("read", "Post", { views: { $gt: 100 } });       // ok: views is number
can("read", "Post", { title: { $gt: "a" } });        // compile error: title is string

// Other operators work on any type
can("read", "Post", { authorId: { $ne: "banned-id" } });
can("read", "Post", { id: { $in: allowedIds } });
can("read", "Post", { published: { $exists: true } });
```

| Operator | Types | Meaning |
|----------|-------|---------|
| `$eq` | any | strict equality |
| `$ne` | any | not equal |
| `$in` | any | value is in array |
| `$nin` | any | value is not in array |
| `$exists` | any | field is/isn't null or undefined |
| `$gt` | `number \| Date` | greater than |
| `$lt` | `number \| Date` | less than |
| `$gte` | `number \| Date` | greater than or equal |
| `$lte` | `number \| Date` | less than or equal |

---

## Loading policies from JSON

Rules can come from the server. `loadPolicy` validates the raw `unknown` wire data and returns a typed result — it never trusts the input.

```ts
const result = loadPolicy<AppSubjects>(serverResponse, subjectMeta);

if (result.ok) {
  // result.rules is ReadonlyArray<AnyRule<AppSubjects>>
  const ability = defineAbility<AppSubjects>().rules((can) => { /* ... */ });
} else {
  // result.errors is ReadonlyArray<PolicyError>
  // PolicyError is a discriminated union:
  //   UnknownResource | UnknownAction | BadCondition | BadOperator
  for (const err of result.errors) {
    switch (err.kind) {
      case "UnknownResource": console.error(err.resource); break;
      case "UnknownAction":   console.error(err.action, err.resource); break;
      case "BadCondition":    console.error(err.field, err.resource); break;
      case "BadOperator":     console.error(err.operator, err.field); break;
    }
  }
}
```

Try it live in the **Policy** tab of the demo — paste any JSON and see typed validation errors.

---

## Adding a new resource

**Step 1** — add to `AppSubjects` in `src/demo/subjects.ts`:

```ts
Video: {
  shape: { id: string; authorId: string; durationSecs: number; published: boolean };
  actions: "read" | "create" | "delete" | "publish";
};
```

**Step 2** — add to `subjectMeta` (required for `loadPolicy` validation):

```ts
Video: {
  validActions: ["read", "create", "delete", "publish"],
  validFields: ["id", "authorId", "durationSecs", "published"],
},
```

**Step 3** — add rules in `buildAbilityFor`:

```ts
can("read", "Video", { published: true });
can("create", "Video");
can("delete", "Video", { authorId: user.id });
```

**Step 4** — use in components — types infer automatically from the subjects map:

```tsx
<Can<AppSubjects, "Video"> I="delete" a="Video" this={video}>
  <button>Delete</button>
</Can>
```

Passing `I="publish"` on `a="Comment"` or a condition field that doesn't exist on `Video.shape` are **compile errors**.

---

## Adding a rule

Open `buildAbilityFor` in `src/demo/subjects.ts`. The `can` and `cannot` callbacks
autocomplete valid actions per resource and type-check condition fields:

```ts
// Fine — durationSecs is number so $gt is valid
can("read", "Video", { durationSecs: { $gt: 300 } });

// Fine — authorId is string so $ne is valid
cannot("delete", "Video", { authorId: { $ne: user.id } });

// Compile error — "stream" is not an action on Video
can("stream", "Video");

// Compile error — "thumbnail" is not a field on Video.shape
can("read", "Video", { thumbnail: "hd" });
```

---

## File structure

```
src/
  ability/
    types.ts      — all TypeScript type definitions (ActionsFor, Condition, OperatorMatcher, …)
    operators.ts  — runtime operator evaluation with exhaustive switch
    matcher.ts    — condition matching and rule evaluation
    ability.ts    — defineAbility() factory and mergeAbilities()
    policy.ts     — loadPolicy(unknown) → PolicyResult validator
    index.ts      — public exports
  react/
    context.tsx   — AbilityProvider, useAbility(), useCan()
    Can.tsx       — <Can>, <Cannot>, <PermissionGate> components
    protect.tsx   — protect() HOC, useProtect(), GuardedElement
    ErrorBoundary.tsx — AbilityErrorBoundary for catching AbilityError
    index.ts      — public exports
  demo/
    subjects.ts   — AppSubjects type, buildAbilityFor(), seed data
    App.tsx       — root app with role switcher and routing
    BlogPost.tsx  — post card with ability-gated buttons
    BlogComment.tsx — comment with ability-gated actions
    PostForm.tsx  — React 19 useActionState form gated by ability
    AdminPage.tsx — protect()-guarded admin panel
    PolicyInspector.tsx — loadPolicy demo with live validation
    RoleSwitcher.tsx — guest / user / admin switcher
  types.test-d.ts — compile-time type assertions (no runtime output)
```

---

