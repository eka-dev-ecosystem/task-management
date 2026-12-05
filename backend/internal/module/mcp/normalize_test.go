package mcp

import "testing"

func TestNormalizeFlexText(t *testing.T) {
	tests := []struct {
		name  string
		input string
		want  string
	}{
		{
			name:  "plain text without escapes unchanged",
			input: "Simple task description with no markdown",
			want:  "Simple task description with no markdown",
		},
		{
			name:  "real newlines unchanged",
			input: "### Header\n- Item 1\n- Item 2",
			want:  "### Header\n- Item 1\n- Item 2",
		},
		{
			name:  "escaped newlines before bullet list converted",
			input: `Jalankan suite:\n- BE Pytest (99/99 PASS).\n- FE Vitest (13/13 PASS).\n- FE Build (PASS).`,
			want:  "Jalankan suite:\n- BE Pytest (99/99 PASS).\n- FE Vitest (13/13 PASS).\n- FE Build (PASS).",
		},
		{
			name:  "escaped newlines before numbered list and indented sub-bullets converted",
			input: `1. Buka /order.\n2. Pilih Export.\n   - Name: Single\n   - Phone Number: Text`,
			want:  "1. Buka /order.\n2. Pilih Export.\n   - Name: Single\n   - Phone Number: Text",
		},
		{
			name:  "windows path outside backticks preserved",
			input: `Sample file: d:\horus\brightworld\ninja_delivery_billing_report_sample.xlsx and C:\new\notes.txt`,
			want:  `Sample file: d:\horus\brightworld\ninja_delivery_billing_report_sample.xlsx and C:\new\notes.txt`,
		},
		{
			name:  "windows path inside backticks preserved alongside escaped newlines",
			input: "Cek file `d:\\horus\\brightworld\\ninja_delivery_billing_report_sample.xlsx` lalu:\\n- Jalankan `D:\\anaconda\\envs\\bw\\Scripts\\pytest.exe`\\n- Selesai.",
			want:  "Cek file `d:\\horus\\brightworld\\ninja_delivery_billing_report_sample.xlsx` lalu:\n- Jalankan `D:\\anaconda\\envs\\bw\\Scripts\\pytest.exe`\n- Selesai.",
		},
		{
			name:  "fenced code block preserved verbatim",
			input: "Contoh:\\n```go\\nfmt.Println(\"hello\\nworld\")\\n```\\nSelesai.",
			want:  "Contoh:\n```go\\nfmt.Println(\"hello\\nworld\")\\n```\nSelesai.",
		},
		{
			name:  "double escaped newline paragraph break converted",
			input: `Paragraf pertama\n\nParagraf kedua`,
			want:  "Paragraf pertama\n\nParagraf kedua",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := normalizeFlexText(tc.input)
			if got != tc.want {
				t.Errorf("normalizeFlexText()\ngot:  %q\nwant: %q", got, tc.want)
			}
		})
	}
}
