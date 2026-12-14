import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ageInUtcDays,
  compareRecentlyAddedBlogs,
  formatAddedDate,
  getLondonDateKey,
  getRecentlyAddedBlogs,
  getRecentlyAddedGroups,
  isRecentlyAdded
} from './recently-added.js'

const now = new Date('2026-03-31T22:00:00.000Z')

test('includes additions from day 0, day 29, and day 30', () => {
  assert.equal(isRecentlyAdded('2026-03-31', now), true)
  assert.equal(isRecentlyAdded('2026-03-02', now), true)
  assert.equal(isRecentlyAdded('2026-03-01', now), true)
})

test('excludes additions older than 30 days and missing dates', () => {
  assert.equal(isRecentlyAdded('2026-02-28', now), false)
  assert.equal(isRecentlyAdded(null, now), false)
  assert.equal(isRecentlyAdded('', now), false)
  assert.equal(isRecentlyAdded('not-a-date', now), false)
  assert.equal(ageInUtcDays('2026-02-28', now), 31)
})

test('formats verified addition dates and leaves unknown dates undisplayed', () => {
  assert.equal(formatAddedDate('2026-10-10'), '10 October 2026')
  assert.equal(formatAddedDate(null), null)
  assert.equal(formatAddedDate('not-a-date'), null)
})

test('uses UTC dates across month boundaries', () => {
  const beforeMidnight = new Date('2026-03-01T23:59:59.999Z')
  const afterMidnight = new Date('2026-03-02T00:00:00.000Z')
  assert.equal(isRecentlyAdded('2026-03-01', beforeMidnight), true)
  assert.equal(isRecentlyAdded('2026-01-30', afterMidnight), false)
})

test('sorts newest additions first and preserves source order for ties', () => {
  const blogs = [
    {
      name: 'Older',
      addedDate: '2026-03-02',
      addedAt: '2026-03-02T10:00:00.000Z'
    },
    {
      name: 'Zed',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T10:00:00.000Z'
    },
    {
      name: 'Alpha',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T10:00:00.000Z'
    },
    { name: 'Missing', addedDate: null }
  ]
  assert.deepEqual(
    getRecentlyAddedBlogs(blogs, now).map((blog) => blog.name),
    ['Zed', 'Alpha', 'Older']
  )
})

test('sorts same-day additions by precise addedAt time and remains deterministic', () => {
  const blogs = [
    {
      name: 'Added Earlier',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T10:00:00.000Z'
    },
    {
      name: 'Added Later',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T15:00:00.000Z',
      favourite: true
    }
  ]
  const first = getRecentlyAddedBlogs(blogs, now).map((blog) => blog.name)
  const second = getRecentlyAddedBlogs(blogs, now).map((blog) => blog.name)
  assert.deepEqual(first, ['Added Later', 'Added Earlier'])
  assert.deepEqual(second, first)
})

test('sorts mixed catalogue entries by their full UTC addition timestamp', () => {
  const entries = [
    {
      name: 'Older blog',
      url: 'https://blog.example/',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T09:00:00.000Z'
    },
    {
      id: 'new-community',
      name: 'New community',
      url: 'https://community.example/',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T15:00:00.000Z'
    },
    {
      id: 'new-website',
      name: 'New website',
      url: 'https://website.example/',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T18:00:00.000Z'
    }
  ]

  assert.deepEqual(
    getRecentlyAddedGroups(entries, now)[0].blogs.map(({ name }) => name),
    ['New website', 'New community', 'Older blog']
  )
})

test('keeps catalogue order when same-day timestamps are not precise', () => {
  const entries = [
    {
      name: 'First catalogue entry',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T12:00:00.000Z'
    },
    {
      name: 'Later catalogue entry',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T12:00:00.000Z'
    },
    {
      name: 'Date-only catalogue entry',
      addedDate: '2026-03-31'
    }
  ]

  assert.deepEqual(
    getRecentlyAddedGroups(entries, now)[0].blogs.map(({ name }) => name),
    [
      'First catalogue entry',
      'Later catalogue entry',
      'Date-only catalogue entry'
    ]
  )
})

test('does not let future timestamps outrank current additions', () => {
  const blogs = [
    {
      name: 'Future metadata',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T23:00:00.000Z'
    },
    {
      name: 'Current addition',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T21:00:00.000Z'
    }
  ]

  assert.deepEqual(
    getRecentlyAddedBlogs(blogs, new Date('2026-03-31T22:00:00.000Z')).map(
      ({ name }) => name
    ),
    ['Current addition', 'Future metadata']
  )
})

test('sorts each date group independently by precise addition time', () => {
  const blogs = [
    {
      name: 'Earlier today',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T09:00:00.000Z'
    },
    {
      name: 'Later today',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T18:00:00.000Z'
    },
    {
      name: 'Earlier yesterday',
      addedDate: '2026-03-30',
      addedAt: '2026-03-30T08:00:00.000Z'
    },
    {
      name: 'Later yesterday',
      addedDate: '2026-03-30',
      addedAt: '2026-03-30T17:00:00.000Z'
    }
  ]

  assert.deepEqual(
    getRecentlyAddedGroups(blogs, now).map(({ blogs: entries }) =>
      entries.map(({ name }) => name)
    ),
    [
      ['Later today', 'Earlier today'],
      ['Later yesterday', 'Earlier yesterday']
    ]
  )
})

test('uses addedDate as the fallback for missing timestamps', () => {
  const blogs = [
    { name: 'Zulu', url: 'https://z.example/', addedDate: '2026-03-30' },
    { name: 'Alpha', url: 'https://a.example/', addedDate: '2026-03-31' },
    {
      name: 'Later timestamp',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T12:00:00.000Z'
    },
    {
      name: 'Same timestamp B',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T12:00:00.000Z'
    },
    {
      name: 'Same timestamp A',
      addedDate: '2026-03-31',
      addedAt: '2026-03-31T12:00:00.000Z'
    }
  ]

  assert.deepEqual(
    getRecentlyAddedGroups(blogs, now)[0].blogs.map(({ name }) => name),
    ['Later timestamp', 'Same timestamp B', 'Same timestamp A', 'Alpha']
  )
  assert.deepEqual(
    getRecentlyAddedGroups(
      blogs,
      new Date('2026-04-01T12:00:00Z')
    )[0].blogs.map(({ name }) => name),
    ['Later timestamp', 'Same timestamp B', 'Same timestamp A', 'Alpha']
  )
  assert.deepEqual(
    getRecentlyAddedGroups(
      blogs,
      new Date('2026-04-01T12:00:00Z')
    )[1].blogs.map(({ name }) => name),
    ['Zulu']
  )
  assert.equal(compareRecentlyAddedBlogs(blogs[1], blogs[0]) < 0, true)
})

test('puts a newly approved same-day submission ahead of older same-day entries', () => {
  const blogs = [
    {
      name: 'Existing same-day blog',
      addedDate: '2026-10-09',
      addedAt: '2026-10-09T09:49:21.549Z'
    },
    {
      name: 'New submission',
      addedDate: '2026-10-09',
      addedAt: '2026-10-09T16:30:00.000Z'
    }
  ]
  assert.deepEqual(
    getRecentlyAddedBlogs(blogs, new Date('2026-10-09T17:00:00.000Z')).map(
      ({ name }) => name
    ),
    ['New submission', 'Existing same-day blog']
  )
})

test('keeps Recently Added independent of favourite status', () => {
  const blogs = [
    { name: 'Newer', addedDate: '2026-03-31', favourite: false },
    { name: 'Older', addedDate: '2026-03-30', favourite: true }
  ]
  assert.deepEqual(
    getRecentlyAddedBlogs(blogs, now).map((blog) => blog.name),
    ['Newer', 'Older']
  )
})

test('groups additions into mutually exclusive date sections', () => {
  const blogs = [
    { name: 'Today', addedDate: '2026-04-01' },
    { name: 'Yesterday', addedDate: '2026-03-31' },
    { name: 'Earlier this week', addedDate: '2026-03-29' },
    { name: 'Last 30 days', addedDate: '2026-03-24' },
    { name: 'Older', addedDate: '2026-03-01' },
    { name: 'Future', addedDate: '2026-04-02' },
    { name: 'Missing', addedDate: null },
    { name: 'Invalid', addedDate: '2026-02-31' }
  ]
  const groups = getRecentlyAddedGroups(blogs, new Date('2026-04-01T12:00:00Z'))

  assert.deepEqual(
    groups.map(({ title, blogs: entries }) => [
      title,
      entries.map(({ name }) => name)
    ]),
    [
      ['Today', ['Today']],
      ['Yesterday', ['Yesterday']],
      ['Earlier This Week', ['Earlier this week']],
      ['Last 30 Days', ['Last 30 days']],
      ['Older Additions', ['Older']]
    ]
  )
})

test('uses Europe/London dates across midnight and daylight saving changes', () => {
  assert.equal(getLondonDateKey(new Date('2026-03-29T00:30:00Z')), '2026-03-29')
  assert.equal(getLondonDateKey(new Date('2026-03-29T01:30:00Z')), '2026-03-29')
  assert.equal(getLondonDateKey(new Date('2026-03-31T23:30:00Z')), '2026-04-01')
  assert.equal(
    isRecentlyAdded('2026-04-01', new Date('2026-03-31T23:30:00Z')),
    true
  )

  const groups = getRecentlyAddedGroups(
    [
      { name: 'London today', addedDate: '2026-04-01' },
      { name: 'London yesterday', addedDate: '2026-03-31' }
    ],
    new Date('2026-03-31T23:30:00Z')
  )
  assert.deepEqual(
    groups.map(({ title }) => title),
    ['Today', 'Yesterday']
  )
})

test('hides empty sections and preserves stable same-date ordering', () => {
  const groups = getRecentlyAddedGroups(
    [
      { name: 'First', addedDate: '2026-04-01' },
      { name: 'Second', addedDate: '2026-04-01' },
      { name: 'Third', addedDate: '2026-04-01' }
    ],
    new Date('2026-04-01T12:00:00Z')
  )
  assert.deepEqual(
    groups.map(({ title }) => title),
    ['Today']
  )
  assert.deepEqual(
    groups[0].blogs.map(({ name }) => name),
    ['First', 'Second', 'Third']
  )
})
