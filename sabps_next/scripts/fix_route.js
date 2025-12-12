const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/api/bookings/[id]/route.js');

try {
    let content = fs.readFileSync(filePath, 'utf8');

    // Identify the bad chunk. It starts after the GET function which ends around line 130
    // and repeats 'const { id } = await params;'

    // We look for the closing brace of GET and then the garbage starts.
    // The GET function ends with '}' then a newline then probably 'const { id }...'

    // Let's find the LAST occurrence of 'export async function DELETE'
    const deleteIdx = content.lastIndexOf('export async function DELETE');

    // We only want ONE DELETE function.
    // Let's find the FIRST occurrence of DELETE.
    const firstDeleteIdx = content.indexOf('export async function DELETE');

    if (deleteIdx !== firstDeleteIdx) {
        // We have duplicates.
        // We want to keep: 
        // 1. Helpers
        // 2. PUT
        // 3. GET (which I inserted)
        // 4. DELETE (original)

        // My previous edit inserted GET *before* PUT? No, I tried to replace PUT.
        // Let's just read the file and slice it. 
        // This is risky with regex. 

        // Plan B: Write the correct content manually? No, file is big.

        // Let's split by 'export async function'
        // parts[0] = imports + helpers
        // parts[1] = GET (if I put it first?) or PUT

        // Wait, looking at the previous 'view_file' (Step 2472):
        // Lines 1-79: Imports + Helpers
        // Lines 80-130: GET function (The one I added, seems correct)
        // Lines 131-369: Garbage starts at 133 'const { id } = await params;' ... then line 274 is DELETE

        // Oh! I see what happened. 
        // I replaced `export async function PUT...` with `export async function GET...`. 
        // So the `PUT` function IS GONE !! And replaced by `GET`.
        // AND the original `PUT` body content (lines 133+) remained as dangling code because I only matched the function signature? 
        // No, I matched `export async function PUT(request, { params }) {`.

        // So I need to:
        // 1. Restore PUT function.
        // 2. Remove the dangling code (lines 133-272).
        // 3. Keep GET function (lines 80-130).
        // 4. Keep DELETE function (lines 274+).

        // Actually, looking at 2472:
        // Line 80: export async function GET...
        // ... ends at 130.
        // Line 133: const { id } = await params; (This is the start of the old PUT body)
        // Line 274: export async function DELETE...

        // So `PUT` header is gone, `PUT` body is there (dangling). 
        // I need to:
        // 1. Read file.
        // 2. Identify the range 133 to 272 (roughly).
        // 3. Wrap it back in `export async function PUT(request, { params }) { ... }` ?? 
        //    Wait, checking content at 133... yes it looks like PUT body.

        // SO constraints: 
        // - Insert `export async function PUT(request, { params }) {` at line 133.
        // - Close it with `}` before `export async function DELETE` at 274.

        // Implementation:
        const lines = content.split('\n');

        // Insert PUT header at line 132 (0-indexed -> 132 is line 133)
        lines.splice(132, 0, 'export async function PUT(request, { params }) {');

        // Insert closing brace before DELETE. 
        // DELETE starts at what was 274. Now it's 275.
        // let's find the line index of 'export async function DELETE'
        const deleteLineIdx = lines.findIndex(l => l.trim().startsWith('export async function DELETE'));

        // Insert '}' before it
        lines.splice(deleteLineIdx, 0, '}');

        fs.writeFileSync(filePath, lines.join('\n'));
        console.log('Fixed route.js structure.');
    } else {
        console.log('No duplicate DELETE found, checking for missing PUT...');
        // If PUT is missing but body exists...
        if (content.indexOf('export async function PUT') === -1 && content.indexOf('const { id } = await params;') > -1) {
            // This logic is fragile.
            // Let's use the line index logic from above, it's safer given the view I just saw.
            const lines = content.split('\n');
            // Line 133 in file view 1-indexed is index 132.
            if (lines[132].trim() === 'const { id } = await params;' || lines[132].trim() === '') {
                // It seems safe to assume the view 2472 is accurate.
                lines.splice(132, 0, 'export async function PUT(request, { params }) {');
                const deleteLineIdx = lines.findIndex(l => l.trim().startsWith('export async function DELETE'));
                lines.splice(deleteLineIdx, 0, '}');
                fs.writeFileSync(filePath, lines.join('\n'));
                console.log('Restored PUT function wrapper.');
            }
        }
    }

} catch (e) {
    console.error(e);
}
