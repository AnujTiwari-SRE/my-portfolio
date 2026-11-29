/// Minimal shell parser — mirrors the JS terminal in js/app.js.
/// Splits a line into (command, args). No execution here; the browser
/// terminal owns execution so the site never depends on WASM to load.
#[derive(Debug, Clone, PartialEq)]
pub struct ParsedCommand {
    pub command: String,
    pub args: Vec<String>,
}

pub fn parse_command(input: &str) -> ParsedCommand {
    let parts: Vec<String> = input
        .split_whitespace()
        .map(|s| s.to_string())
        .collect();
    let mut it = parts.into_iter();
    ParsedCommand {
        command: it.next().unwrap_or_default(),
        args: it.collect(),
    }
}

pub const COMMANDS: &[&str] = &[
    "help", "whoami", "neofetch", "ls", "cd", "pwd", "cat", "open", "projects",
    "experience", "skills", "education", "contact", "resume", "clear", "date",
    "echo", "sudo", "matrix", "hack", "defend", "scheduler", "git", "idor",
];

pub fn is_known_command(cmd: &str) -> bool {
    COMMANDS.contains(&cmd)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_open() {
        let p = parse_command("open 1");
        assert_eq!(p.command, "open");
        assert_eq!(p.args, vec!["1"]);
    }
    #[test]
    fn unknown_is_unknown() {
        assert!(!is_known_command("hi"));
    }
}
