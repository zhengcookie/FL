package favorite

import (
	"forklift-training/internal/testutil"
	"os"
	"testing"
)

func TestMain(m *testing.M) { os.Exit(testutil.RunWithPortal(m)) }
