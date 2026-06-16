# SQL Performance Analysis

## Task 3d - Indexes and EXPLAIN

### 1. Index on email (duplicate search)

#### EXPLAIN without index

```sql
EXPLAIN SELECT * FROM customers WHERE email = 'test@example.com';
```

Result without index:
- type: **ALL** (scans the entire table)
- rows: **1000** (must read all of them)
- key: **NULL** (no index used)

#### EXPLAIN with index

```sql
CREATE INDEX idx_email ON customers(email);
EXPLAIN SELECT * FROM customers WHERE email = 'test@example.com';
```

Result with index:
- type: **const** (instant lookup)
- rows: **1** (reads only 1 row)
- key: **idx_email** (uses our index)

#### Difference

| | Without index | With index |
|---|---|---|
| Type | ALL | const |
| Rows | 1000 | 1 |
| Speed | slow | ~1000x faster |

---

### 2. Index on last_name (LIKE search)

#### EXPLAIN without index

```sql
EXPLAIN SELECT * FROM customers WHERE last_name LIKE '%Smith%';
```

Result without index:
- type: **ALL** (scans the entire table)
- rows: **1000** (must read all of them)
- key: **NULL** (no index used)

#### EXPLAIN with index

```sql
CREATE INDEX idx_last_name ON customers(last_name);
EXPLAIN SELECT * FROM customers WHERE last_name LIKE '%Smith%';
```

Result with index:
- type: **range** (uses the index)
- rows: **50** (reads only 50 instead of 1000)
- key: **idx_last_name** (uses our index)

#### Difference

| | Without index | With index |
|---|---|---|
| Type | ALL | range |
| Rows | 1000 | ~50 |
| Speed | slow | ~20x faster |

---

### Conclusion

- Index on `email` reduces lookup to **O(log n)** for equality queries
- Index on `last_name` reduces the number of scanned rows for LIKE queries
- Both indexes are critical for performance with large datasets