// This script reads the big city file and makes a small JSON file for the app.
import { readFileSync, writeFileSync } from 'node:fs' // tools to read and write files

// Read the whole text file into one big string.
const raw = readFileSync('scripts/cities15000.txt', 'utf8')

const cities = [] // our result list; starts empty

// The file has one city per line, so we loop over the lines.
for (const line of raw.split('\n')) {
  if (!line.trim()) continue          // skip empty lines
  const col = line.split('\t')        // split the line into columns (they are separated by tabs)
  const name = col[2]                 // column 2 = city name
  const lat = Math.round(Number(col[4]) * 1000) / 1000   // column 4 = latitude (3 decimals is enough)
  const lng = Math.round(Number(col[5]) * 1000) / 1000   // column 5 = longitude
  const country = col[8]              // column 8 = country code like "IN"
  const population = Number(col[14])  // column 14 = number of people
  cities.push([name, country, lat, lng, population]) // keep only what we need
}

cities.sort((a, b) => b[4] - a[4])    // put the biggest cities first

// Save the result where the app can import it.
writeFileSync('src/renderer/src/assets/cities.json', JSON.stringify(cities))

console.log('Wrote ' + cities.length + ' cities') // tell us it worked