// This script reads the big city file and the state-name file, and writes a small JSON file for the app.
import { readFileSync, writeFileSync } from 'node:fs' // tools to read and write files

// STEP A: build a lookup from a state code to its name.
// Lines look like: "IN.35<TAB>Madhya Pradesh<TAB>Madhya Pradesh<TAB>1264542"
const states = new Map()                               // "IN.35" -> "Madhya Pradesh"
const adminRaw = readFileSync('scripts/admin1CodesASCII.txt', 'utf8')
for (const line of adminRaw.split('\n')) {
  if (!line.trim()) continue                           // skip empty lines
  const col = line.split('\t')                         // columns are separated by tabs
  states.set(col[0], col[2])                           // column 0 = "country.code", column 2 = plain-letters name
}

// STEP B: read the cities.
const raw = readFileSync('scripts/cities15000.txt', 'utf8')
const cities = []                                      // our result list; starts empty

for (const line of raw.split('\n')) {
  if (!line.trim()) continue                           // skip empty lines
  const col = line.split('\t')                         // split the line into columns
  const name = col[2]                                  // column 2 = city name in plain letters
  const lat = Math.round(Number(col[4]) * 1000) / 1000 // column 4 = latitude (3 decimals is enough)
  const lng = Math.round(Number(col[5]) * 1000) / 1000 // column 5 = longitude
  const country = col[8]                               // column 8 = country code like "IN"
  const admin1 = col[10]                               // column 10 = state code inside the country
  const population = Number(col[14])                   // column 14 = number of people
  const state = states.get(`${country}.${admin1}`) ?? '' // look up the state name; empty if unknown
  cities.push([name, country, lat, lng, population, state]) // the state is added as a 6th value at the end
}

cities.sort((a, b) => b[4] - a[4])                     // biggest cities first

// Save the result where the app can import it.
writeFileSync('src/renderer/src/assets/cities.json', JSON.stringify(cities))

console.log('Wrote ' + cities.length + ' cities')      // tell us it worked
console.log('Cities with a state name: ' + cities.filter((c) => c[5]).length) // check the lookup worked